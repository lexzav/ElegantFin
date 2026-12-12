"""Create a versioned NPM deployment in a new output folder."""
from pathlib import Path
import hashlib
import sys

here = Path(__file__).resolve().parent
out = Path(sys.argv[1])
out.mkdir(parents=True)
conf = (here / "advanced.conf").read_text()
check = (here / "check.sh").read_text()
for ext, name in [('js', 'cue-sheet.js'), ('css', 'cue-adaptive.css')]:
    data = (here.parents[1] / 'Theme' / name).read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    dest = f'cue-sheet-{digest[:12]}.{ext}'
    (out / dest).write_bytes(data)
    conf = conf.replace(f'ASSET.{ext}', dest)
    check = check.replace(f'ASSET.{ext}', dest).replace(f'HASH_{ext}', digest)
(out / 'advanced.conf').write_text(conf)
(out / 'check.sh').write_text(check)
