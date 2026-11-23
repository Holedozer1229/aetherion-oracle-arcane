"""End-to-end integration tests for unified Aetherion platform service."""

import unittest

from src.aetherion.app.service import AetherionPlatformService
from src.aetherion.security.redactor import redact_sensitive_data
from src.aetherion.security.subprocess_guard import safe_run_command
from src.aetherion.ui.terminal import render_status_banner


class TestPlatformIntegration(unittest.TestCase):
    def test_service_initialization(self):
        service = AetherionPlatformService()
        overview = service.get_status_overview()
        self.assertEqual(overview["status"], "operational")
        self.assertTrue(overview["read_only"])
        self.assertGreater(overview["memorial_count"], 0)

    def test_secret_redaction_in_data_structures(self):
        sensitive_payload = {
            "user": "alice",
            "password": "supersecretpassword",
            "private_key": "5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ",
            "metadata": {
                "mnemonic": "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
                "normal": "value",
            },
        }
        redacted = redact_sensitive_data(sensitive_payload)
        self.assertEqual(redacted["password"], "[REDACTED]")
        self.assertEqual(redacted["private_key"], "[REDACTED]")
        self.assertEqual(redacted["metadata"]["mnemonic"], "[REDACTED]")
        self.assertEqual(redacted["metadata"]["normal"], "value")

    def test_safe_subprocess_timeout(self):
        # Test safe execution with short timeout
        import sys
        res = safe_run_command([sys.executable, "-c", "import time; time.sleep(0.01)"], timeout=5)
        self.assertEqual(res.status, "ok")
        self.assertEqual(res.returncode, 0)

    def test_terminal_banner_render(self):
        status = {
            "status": "operational",
            "environment": "production",
            "read_only": True,
            "node_connected": False,
            "rpc_endpoint": "http://127.0.0.1:9432",
        }
        banner = render_status_banner(status)
        self.assertIn("AETHERION ORACLE ARCANE", banner)
        self.assertIn("OPERATIONAL", banner)
        self.assertIn("READ-ONLY", banner)
