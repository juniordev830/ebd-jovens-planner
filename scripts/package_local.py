"""Package the built local-only browser app, without user files or source tree."""
import argparse
import hashlib
import json
import os
import tempfile
from pathlib import Path
import re
import zipfile

ASSET = re.compile(r'[A-Za-z0-9_.-]+-[A-Za-z0-9_-]+\.(?:js|css|woff2)\Z')
NOTICE = re.compile(r'(?:licen[cs]e(?:[-_.].*)?|notice(?:[-_.].*)?|copyrightnotice(?:[-_.].*)?|feel-free\.md)\Z', re.I)


def package(root: Path, target: Path) -> None:
    root = root.resolve()
    files = {}

    def include(name, path):
        if not path.is_file() or path.is_symlink():
            raise ValueError(f'Arquivo obrigatório inválido: {name}')
        files[name] = path.read_bytes()

    dist = root / 'dist'
    assets = dist / 'assets'
    if dist.is_symlink() or assets.is_symlink() or not assets.is_dir():
        raise ValueError('Execute npm run build antes de empacotar.')
    if {p.name for p in dist.iterdir()} != {'index.html', 'assets'}:
        raise ValueError('Arquivos inesperados em dist; gere um build limpo.')
    include('app/index.html', dist / 'index.html')
    for path in sorted(assets.iterdir()):
        if not ASSET.fullmatch(path.name):
            raise ValueError('Asset inesperado em dist; gere um build limpo.')
        include('app/assets/' + path.name, path)
    if not any(p.endswith('.js') for p in files) or not any(p.endswith('.woff2') for p in files):
        raise ValueError('Build incompleto.')
    include('LICENSE', root / 'LICENSE')
    include('licenses/DM-Sans-LICENSE.txt', root / 'src/assets/DM-Sans-LICENSE.txt')
    lock = json.loads((root / 'package-lock.json').read_text(encoding='utf-8'))
    version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
    if (not isinstance(version, str) or not re.fullmatch(r'\d+\.\d+\.\d+', version)
            or lock.get('version') != version or lock['packages']['']['version'] != version):
        raise ValueError('Versão do projeto difere do lock ou é inválida.')
    files['VERSION.txt'] = (version + '\n').encode('ascii')
    include('CHANGELOG.md', root / 'CHANGELOG.md')
    inventory = []
    for name, meta in sorted(lock['packages'].items()):
        if not name or (meta.get('dev') and name != 'node_modules/vite'):
            continue
        if not re.fullmatch(r'node_modules/(?:[@A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+', name) or '..' in name.split('/'):
            raise ValueError('Caminho de dependência inválido.')
        directory = root / name
        installed = json.loads((directory / 'package.json').read_text(encoding='utf-8'))
        if installed['version'] != meta['version']:
            raise ValueError(f'Versão instalada difere do lock: {name}. Execute npm ci.')
        licenses = sorted(p for p in directory.iterdir() if NOTICE.fullmatch(p.name))
        if not licenses:
            raise ValueError(f'Licença ausente: {name}')
        for path in licenses:
            include('licenses/' + name + '/' + path.name, path)
        if name == 'node_modules/@pdf-lib/standard-fonts':
            include('licenses/Adobe-AFM.txt', root / 'docs/licenses/Adobe-AFM.txt')
            include('licenses/afm-MIT.txt', root / 'docs/licenses/afm-MIT.txt')
            include('licenses/' + name + '/README.md', directory / 'README.md')
        inventory.append(f"{name}: {meta['version']} — {meta.get('license', 'consulte o texto incluído')}")
    files['licenses/DEPENDENCIAS.txt'] = ('\n'.join(inventory) + '\n').encode('utf-8')
    include('LEIA-ME.txt', root / 'docs/INSTALACAO-LOCAL.txt')
    files['SHA256SUMS'] = ''.join(
        f'{hashlib.sha256(data).hexdigest()}  {name}\n' for name, data in sorted(files.items())
    ).encode('utf-8')
    # Publish only after the ZIP is closed and flushed. The hard link is
    # exclusive: an existing destination cannot be modified or overwritten.
    # A filesystem without hard links fails closed rather than exposing a
    # partially written ZIP.
    fd, temporary = tempfile.mkstemp(prefix='.ebd-package-', dir=target.parent)
    try:
        with os.fdopen(fd, 'w+b') as stream:
            with zipfile.ZipFile(stream, 'w', compression=zipfile.ZIP_STORED) as archive:
                for name, data in sorted(files.items()):
                    info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    archive.writestr(info, data)
            stream.flush()
            os.fsync(stream.fileno())
        os.link(temporary, target)
    finally:
        os.unlink(temporary)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='Novo arquivo ZIP (não sobrescreve)')
    args = parser.parse_args()
    try:
        package(Path(__file__).resolve().parent.parent, args.output)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f'Pacote não criado: {error}\n')
