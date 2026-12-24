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
            'node_modules/demo/LICENSE': 'demo license',
            'node_modules/demo/package.json': json.dumps({'version': '1.2.3'}),
            'node_modules/vite/LICENSE.md': 'Vite license',
            'node_modules/vite/package.json': json.dumps({'version': '7.0.0'}),
            'package-lock.json': json.dumps({'packages': {'node_modules/demo': {'version': '1.2.3', 'license': 'MIT'},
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
                'licenses/node_modules/vite/LICENSE.md', 'LEIA-ME.txt'})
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

    def test_rejects_unexpected_asset(self):
        (self.root / 'dist/assets/backup.json').write_text('private')
        with self.assertRaisesRegex(ValueError, 'Asset inesperado'):
            package(self.root, self.root / 'a.zip')


if __name__ == '__main__':
    unittest.main()
