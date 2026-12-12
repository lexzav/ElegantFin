/* Cue Sheet for Jellyfin Web. Uses the active client, never a stored API key. */
(() => {
    if (window.elegantFinCueSheet) return;
    window.elegantFinCueSheet = true;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let session;
    let pending;

    function context() {
        const rows = [...document.querySelectorAll('#indexPage #homeTab .sections, #indexPage .homeSectionsContainer')]
            .find(element => !element.closest('.hide, #favoritesTab') && element.getClientRects().length);
        if (!rows) return;
        const client = window.ApiClient || window.ServerConnections?.currentApiClient?.();
        const user = client?.getCurrentUserId?.();
        if (!user || typeof client.getItems !== 'function') return;
        return { rows, client, user };
    }

    function render(state, movies) {
        const root = document.createElement('section');
        root.className = 'efCue';
        root.setAttribute('aria-label', 'Featured movies');
        root.innerHTML = '<a class="efCueHero"><div class="efCueCopy"><small>FEATURED FILM</small><h2></h2><p></p><span>Movie details ↗</span></div></a><div class="efCueRail"></div>';
        const hero = root.querySelector('a');
        const rail = root.querySelector('.efCueRail');
        const signal = state.controller.signal;
        let selected = -1;
        let timer;
        let hovering = false;
        const buttons = movies.map((movie, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'efCueTile';
            const image = document.createElement('img');
            image.alt = '';
            const backdrop = movie.BackdropImageTags?.[0];
            image.src = state.client.getImageUrl(movie.Id, {
                type: backdrop ? 'Backdrop' : 'Primary', tag: backdrop || movie.ImageTags?.Primary,
                maxWidth: 1600, quality: 88
            });
            const label = document.createElement('span');
            label.textContent = movie.Name;
            button.append(image, label, document.createElement('i'));
            button.onpointerenter = event => { if (event.pointerType === 'mouse') select(index); };
            button.onfocus = () => select(index);
            button.onclick = () => select(index);
            rail.append(button);
            return button;
        });

        function sync() {
            if (!timer) return;
            if (hovering || root.contains(document.activeElement) || document.hidden || reduced.matches) timer.pause();
            else timer.play();
        }

        function select(index) {
            if (index === selected || signal.aborted) return;
            selected = index;
            const movie = movies[index];
            buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
            const art = buttons[index].querySelector('img').cloneNode();
            hero.querySelector('img')?.remove();
            // Sample only same-origin artwork. Keep the default accent if the image is unavailable.
            art.onload = () => {
                if (selected !== index || signal.aborted || !art.isConnected) return;
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 1;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(art, 0, 0, 1, 1);
                    const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
                    const peak = Math.max(1, ...rgb);
                    const tint = rgb.map(channel => Math.round(130 + 105 * channel / peak));
                    root.style.setProperty('--cue-light', 'rgb(' + tint.join(',') + ')');
                } catch {
                    root.style.removeProperty('--cue-light');
                }
            };
            hero.prepend(art);
            hero.classList.toggle('efCuePortrait', !movie.BackdropImageTags?.length);
            hero.href = '#/details?id=' + encodeURIComponent(movie.Id) + '&serverId=' + encodeURIComponent(movie.ServerId || state.client.serverId?.() || '');
            hero.querySelector('h2').textContent = movie.Name;
            const minutes = Math.round(movie.RunTimeTicks / 600000000);
            hero.querySelector('p').textContent = [movie.ProductionYear, movie.Genres?.[0], minutes && minutes + ' min', movie.OfficialRating].filter(Boolean).join(' · ');
            if (timer) timer.cancel();
            if (movies.length > 1 && buttons[index].animate) {
                timer = buttons[index].querySelector('i').animate(
                    [{transform:'scaleX(0)'},{transform:'scaleX(1)'}], { duration:7000, fill:'forwards' }
                );
                timer.onfinish = () => select((index + 1) % movies.length);
                sync();
            }
        }

        root.onpointerenter = event => { if (event.pointerType === 'mouse') { hovering = true; sync(); } };
        root.onpointerleave = event => { if (event.pointerType === 'mouse') { hovering = false; sync(); } };
        root.addEventListener('focusin', sync, {signal});
        root.addEventListener('focusout', () => queueMicrotask(sync), {signal});
        root.onkeydown = event => {
            const index = buttons.indexOf(event.target);
            const stacked = matchMedia('(max-width: 44em)').matches;
            const next = stacked ? 'ArrowRight' : 'ArrowDown';
            const prev = stacked ? 'ArrowLeft' : 'ArrowUp';
            let target;
            if (movies.length > 1 && event.target === hero && event.key === (stacked ? 'ArrowDown' : 'ArrowRight')) target = buttons[selected];
            if (index >= 0 && event.key === next) target = buttons[index + 1];
            if (index >= 0 && event.key === prev) target = buttons[index - 1];
            if (index >= 0 && event.key === (stacked ? 'ArrowUp' : 'ArrowLeft')) target = hero;
            if (target) {
                event.preventDefault();
                event.stopPropagation();
                target.focus();
            }
        };
        document.addEventListener('visibilitychange', sync, {signal});
        reduced.addEventListener('change', sync, {signal});
        signal.addEventListener('abort', () => { timer?.cancel(); root.remove(); });
        state.rows.before(root);
        state.root = root;
        if (movies.length === 1) rail.hidden = true;
        select(0);
    }

    function refresh(force = false) {
        const next = context();
        if (!force && session && next && session.rows === next.rows && session.user === next.user &&
            session.client === next.client && (!session.root || session.root.isConnected)) return;
        session?.controller.abort();
        session = undefined;
        if (!next) return;
        const state = session = {...next, controller:new AbortController()};
        Promise.resolve().then(() => state.client.getItems(state.user, {
            Recursive:true, IncludeItemTypes:'Movie', Filters:'IsUnplayed', SortBy:'Random',
            Limit:48, Fields:'Genres', EnableUserData:true, ImageTypeLimit:1
        })).then(result => {
            const active = context();
            if (session !== state || active?.rows !== state.rows || active.user !== state.user || active.client !== state.client) return;
            const eligible = result.Items.filter(movie => movie.UserData?.Played === false &&
                !movie.UserData.PlaybackPositionTicks && !movie.UserData.PlayedPercentage &&
                movie.Id && movie.Name && (movie.BackdropImageTags?.length || movie.ImageTags?.Primary));
            if (eligible.length) render(state, eligible.slice(0, 4));
        }).catch(error => {
            if (session !== state) return;
            console.warn('Cue Sheet could not load featured movies.', error.message);
            const retry = setTimeout(() => refresh(true), 30000);
            state.controller.signal.addEventListener('abort', () => clearTimeout(retry));
        });
    }
    function schedule() {
        if (pending) return;
        pending = requestAnimationFrame(() => { pending = null; refresh(); });
    }
    new MutationObserver(schedule).observe(document.documentElement, {
        childList:true, subtree:true, attributes:true, attributeFilter:['class']
    });
    document.addEventListener('viewshow', () => refresh(true), true);
    window.addEventListener('hashchange', schedule);
    window.addEventListener('pageshow', schedule);
    schedule();
})();
