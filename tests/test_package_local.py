import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from package_local import package


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        for name, text in {
            'dist/index.html': 'demo', 'dist/assets/index-abc.js': 'js',
            'dist/assets/font-abc.woff2': 'font', 'LICENSE': 'MIT',
            'src/assets/DM-Sans-LICENSE.txt': 'OFL', 'docs/INSTALACAO-LOCAL.txt': 'readme',
            'CHANGELOG.md': 'changelog', 'package.json': '{"version":"1.0.1"}',
            'node_modules/demo/LICENSE': 'demo license',
            'node_modules/demo/package.json': json.dumps({'version': '1.2.3'}),
            'node_modules/vite/LICENSE.md': 'Vite license',
            'node_modules/vite/package.json': json.dumps({'version': '7.0.0'}),
            'package-lock.json': json.dumps({'version': '1.0.1', 'packages': {'': {'version': '1.0.1'}, 'node_modules/demo': {'version': '1.2.3', 'license': 'MIT'},
                'node_modules/vite': {'version': '7.0.0', 'dev': True, 'license': 'MIT'}}}),
            '.env': 'private', 'backup.json': 'private data',
        }.items():
            p = self.root / name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text, encoding='utf-8')

    def test_same_bytes_and_only_allowlisted_files(self):
        first, second = self.root / 'first.zip', self.root / 'second.zip'
        package(self.root, first)
        package(self.root, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        with zipfile.ZipFile(first) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(set(z.namelist()), {'app/index.html', 'app/assets/index-abc.js',
                'app/assets/font-abc.woff2', 'LICENSE', 'licenses/DM-Sans-LICENSE.txt',
                'licenses/DEPENDENCIAS.txt', 'licenses/node_modules/demo/LICENSE',
                'licenses/node_modules/vite/LICENSE.md', 'LEIA-ME.txt', 'CHANGELOG.md', 'VERSION.txt', 'SHA256SUMS'})
            self.assertEqual(z.read('VERSION.txt'), b'1.0.1\n')
            manifest = dict((name, digest) for digest, name in (line.split('  ', 1) for line in z.read('SHA256SUMS').decode().splitlines()))
            self.assertEqual(set(manifest), set(z.namelist()) - {'SHA256SUMS'})
            for name, digest in manifest.items():
                self.assertEqual(hashlib.sha256(z.read(name)).hexdigest(), digest)
        with self.assertRaises(FileExistsError):
            package(self.root, first)

    def test_rejects_mismatch_and_missing_license(self):
        p = self.root / 'node_modules/demo/package.json'
        p.write_text('{"version":"0.0.0"}')
        with self.assertRaisesRegex(ValueError, 'difere do lock'):
            package(self.root, self.root / 'a.zip')
        p.write_text('{"version":"1.2.3"}')
        (self.root / 'node_modules/demo/LICENSE').unlink()
        with self.assertRaisesRegex(ValueError, 'Licença ausente'):
            package(self.root, self.root / 'b.zip')
        self.assertFalse((self.root / 'a.zip').exists())
        self.assertFalse((self.root / 'b.zip').exists())

    def test_version_mismatch_rejected(self):
        (self.root / "package.json").write_text('{ "version": "1.0.2" }')
        with self.assertRaisesRegex(ValueError, "Versão do projeto"):
            package(self.root, self.root / "mismatch.zip")
        self.assertFalse((self.root / "mismatch.zip").exists())

    def test_vite_notice_required_and_version_checked(self):
        p = self.root / 'node_modules/vite/package.json'
        p.write_text('{"version":"0.0.0"}')
        with self.assertRaisesRegex(ValueError, 'difere do lock'):
            package(self.root, self.root / 'vite.zip')
        p.write_text('{"version":"7.0.0"}')
        (self.root / 'node_modules/vite/LICENSE.md').unlink()
        with self.assertRaisesRegex(ValueError, 'Licença ausente'):
            package(self.root, self.root / 'vite.zip')

    def test_failed_write_does_not_leave_partial_package(self):
        target = self.root / 'failed.zip'
        with patch.object(zipfile.ZipFile, 'writestr', side_effect=OSError('falha')):
            with self.assertRaises(OSError):
                package(self.root, target)
        self.assertFalse(target.exists())
        self.assertEqual(list(self.root.glob('.ebd-package-*')), [])

    def test_preserves_pdf_runtime_notices(self):
        lock_path = self.root / 'package-lock.json'
        lock = json.loads(lock_path.read_text())
        for name in ('node_modules/@pdf-lib/standard-fonts', 'node_modules/tslib'):
            lock['packages'][name] = {'version': '1.0.0', 'license': 'MIT'}
            directory = self.root / name
            directory.mkdir(parents=True)
            (directory / 'package.json').write_text('{"version":"1.0.0"}')
            (directory / 'LICENSE.md').write_text('license')
        lock_path.write_text(json.dumps(lock))
        (self.root / 'node_modules/tslib/CopyrightNotice.txt').write_text('notice')
        (self.root / 'node_modules/@pdf-lib/standard-fonts/README.md').write_text('fork attribution')
        afm = self.root / 'docs/licenses/Adobe-AFM.txt'
        afm.parent.mkdir()
        afm.write_text('metrics notice')
        (afm.parent / 'afm-MIT.txt').write_text('original MIT')
        output = self.root / 'pdf.zip'
        package(self.root, output)
        with zipfile.ZipFile(output) as z:
            self.assertEqual(z.read('licenses/Adobe-AFM.txt'), b'metrics notice')
            self.assertEqual(z.read('licenses/afm-MIT.txt'), b'original MIT')
            self.assertEqual(z.read('licenses/node_modules/tslib/CopyrightNotice.txt'), b'notice')
            self.assertEqual(z.read('licenses/node_modules/@pdf-lib/standard-fonts/README.md'), b'fork attribution')
        afm.unlink()
        with self.assertRaisesRegex(ValueError, 'Arquivo obrigatório inválido'):
            package(self.root, self.root / 'without-afm.zip')

    def test_rejects_unexpected_asset(self):
        (self.root / 'dist/assets/backup.json').write_text('private')
        with self.assertRaisesRegex(ValueError, 'Asset inesperado'):
            package(self.root, self.root / 'a.zip')


if __name__ == '__main__':
    unittest.main()
