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
        const portrait = matchMedia('(orientation: portrait)');
        const artwork = new Map();
        let revision = 0;
        function load(movie, type, tag, imageIndex = 0) {
            if (!tag) return Promise.resolve(null);
            return new Promise(resolve => {
                const img = new Image();
                img.alt = '';
                const timeout = setTimeout(() => done(null), 5000);
                function done(result) {
                    clearTimeout(timeout);
                    img.onload = img.onerror = null;
                    resolve(result);
                }
                img.onload = () => done(img);
                img.onerror = () => done(null);
                img.src = state.client.getImageUrl(movie.Id, {
                    type, tag, index: imageIndex, maxWidth: type === 'Primary' ? 640 : 1920, quality: 90
                });
            }).catch(() => null);
        }
        async function prepare(movie) {
            const tags = movie.BackdropImageTags || [];
            const [poster, first] = await Promise.all([
                load(movie, 'Primary', movie.ImageTags?.Primary),
                load(movie, 'Backdrop', tags[0])
            ]);
            const ratio = img => img.naturalWidth / img.naturalHeight;
            let wide = first;
            if (!first || first.naturalWidth < 1280 || ratio(first) < 1.55) {
                const alt = await load(movie, 'Backdrop', tags[1], 1);
                if (alt && (!first || (ratio(alt) >= 1.55 &&
                    (ratio(first) < 1.55 || alt.naturalWidth > first.naturalWidth)))) wide = alt;
            }
            if (!poster && wide && ratio(wide) < 1.2) return {poster:wide};
            return {poster, wide};
        }
        const buttons = movies.map((movie, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'efCueTile';
            const image = new Image();
            image.alt = '';
            const ready = prepare(movie);
            artwork.set(movie, ready);
            ready.then(({wide, poster}) => {
                if (signal.aborted) return;
                if (wide || poster) image.src = (wide || poster).src;
                else {
                    button.hidden = true;
                    if (index === selected) advance();
                }
                rail.hidden = buttons.filter(b => !b.hidden).length < 2;
            });
            const label = document.createElement('span');
            label.textContent = movie.Name;
            const synopsis = document.createElement('span');
            synopsis.className = 'efCueSynopsis';
            synopsis.textContent = movie.Overview?.trim() || '';
            button.append(image, label, synopsis, document.createElement('i'));
            button.onpointerenter = event => { if (event.pointerType === 'mouse') select(index); };
            button.onfocus = () => select(index);
            button.onclick = () => select(index);
            rail.append(button);
            return button;
        });

        function sync() {
            const paused = hovering || root.contains(document.activeElement) || document.hidden || reduced.matches;
            root.classList.toggle('efCuePaused', paused);
            if (!timer) return;
            if (paused) timer.pause();
            else timer.play();
        }

        function advance() {
            for (let step = 1; step <= buttons.length; step++) {
                const next = (selected + step) % buttons.length;
                if (!buttons[next].hidden) return select(next);
            }
            timer?.cancel();
            root.hidden = true;
        }

        function paint(index, request) {
            const movie = movies[index];
            artwork.get(movie).then(({wide, poster}) => {
                if (request !== revision || selected !== index || signal.aborted || (!poster && !wide)) return;
                const ratio = wide && wide.naturalWidth / wide.naturalHeight;
                let layout = 'cinematic';
                if (!wide || (poster && (wide.naturalWidth < 960 || ratio < 1.45))) layout = 'poster';
                else if (poster && (wide.naturalWidth < 1280 || ratio < 1.65 || index % 2)) layout = 'hybrid';
                if (portrait.matches && layout === 'hybrid') layout = 'cinematic';
                hero.dataset.layout = layout;
                const layer = document.createElement('div');
                layer.className = 'efCueScene ' + layout;
                const main = layout === 'poster' ? poster : wide;
                const background = main.cloneNode();
                background.className = 'efCueBackdrop';
                layer.append(background);
                if (layout !== 'cinematic') {
                    const cover = poster.cloneNode();
                    cover.className = 'efCueCover';
                    layer.append(cover);
                }
                hero.prepend(layer);
                root.style.removeProperty('--cue-light');
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 8;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(main, 0, 0, 8, 8);
                    const pixels = ctx.getImageData(0, 0, 8, 8).data;
                    let best = 0;
                    for (let n = 0; n < pixels.length; n += 4) {
                        const rgb = Array.from(pixels.slice(n, n + 3));
                        const peak = Math.max(...rgb);
                        const score = peak - Math.min(...rgb);
                        if (score <= best) continue;
                        best = score;
                        const tint = rgb.map(c => Math.round(130 + 120 * c / peak));
                        root.style.setProperty('--cue-light', 'rgb(' + tint.join(',') + ')');
                    }
                } catch { /* Cross-origin artwork keeps the default tint. */ }
            });
        }
        function transition(index) {
            const old = hero.querySelector('.efCueScene:not(.leaving)');
            if (old) {
                old.classList.add('leaving');
                if (reduced.matches) old.remove();
                else setTimeout(() => old.remove(), 650);
            }
            paint(index, ++revision);
        }
        portrait.addEventListener('change', () => transition(selected), {signal});

        function select(index) {
            if (index === selected || signal.aborted || buttons[index].hidden) return;
            selected = index;
            const movie = movies[index];
            buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
            transition(index);
            hero.classList.toggle('efCueLong', movie.Name.length > 22);
            const copy = hero.querySelector('.efCueCopy');
            if (!reduced.matches && copy.animate) copy.animate(
                [{opacity:0, transform:'translateY(14px)'}, {opacity:1, transform:'none'}],
                {duration:550, easing:'ease-out'}
            );
            hero.href = '#/details?id=' + encodeURIComponent(movie.Id) + '&serverId=' + encodeURIComponent(movie.ServerId || state.client.serverId?.() || '');
            hero.querySelector('h2').textContent = movie.Name;
            const minutes = Math.round(movie.RunTimeTicks / 600000000);
            hero.querySelector('p').textContent = [movie.ProductionYear, movie.Genres?.[0], minutes && minutes + ' min', movie.OfficialRating].filter(Boolean).join(' · ');
            if (timer) timer.cancel();
            if (movies.length > 1 && buttons[index].animate) {
                timer = buttons[index].querySelector('i').animate(
                    [{transform:'scaleX(0)'},{transform:'scaleX(1)'}], { duration:10000, fill:'forwards' }
                );
                timer.onfinish = advance;
                sync();
            }
        }

        root.onpointerenter = event => { if (event.pointerType === 'mouse') { hovering = true; sync(); } };
        root.onpointerleave = event => { if (event.pointerType === 'mouse') { hovering = false; sync(); } };
        root.addEventListener('focusin', sync, {signal});
        root.addEventListener('focusout', () => queueMicrotask(sync), {signal});
        root.onkeydown = event => {
            const visible = buttons.filter(b => !b.hidden);
            const index = visible.indexOf(event.target);
            const stacked = getComputedStyle(rail).flexDirection === 'row';
            const next = stacked ? 'ArrowRight' : 'ArrowDown';
            const prev = stacked ? 'ArrowLeft' : 'ArrowUp';
            let target;
            if (visible.length > 1 && event.target === hero && event.key === (stacked ? 'ArrowDown' : 'ArrowRight')) target = buttons[selected];
            if (index >= 0 && event.key === next) target = visible[index + 1];
            if (index >= 0 && event.key === prev) target = visible[index - 1];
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
            Limit:48, Fields:'Genres,Overview', EnableUserData:true, ImageTypeLimit:2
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
