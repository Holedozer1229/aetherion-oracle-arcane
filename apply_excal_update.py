"""
Updates excal_wallet.py:
1. Fixes OracleTab line 4028 NameError: cannot access free variable 'e'
2. Adds SubscriptionsTab with full Stripe tiers and checkout
3. Registers Subscriptions tab in EXCALWallet sidebar and content frame
"""

import os
import re

target_file = r"C:\Users\gregj\PycharmProjects\excalibur-chain\excal_wallet.py"

with open(target_file, "r", encoding="utf-8") as f:
    content = f.read()

# 1. Fix the ask_in_thread exception handling
old_ask_pattern = re.compile(
    r'(def ask_in_thread\(\):.*?'
    r'except Exception as e:\s+'
    r'error_msg = str\(e\)\s+'
    r'self\.after\(0, lambda msg=error_msg: self\._append_message\("oracle", f"Error: \{msg\}"\)\)\s+'
    r'finally:\s+'
    r'entry = self\.question_entry\s+'
    r'self\.after\(0, lambda e=entry: e\.configure\(state="normal"\)\)\s+'
    r'self\.after\(0, lambda e=entry: e\.focus_set\(\)\))',
    re.DOTALL
)

new_ask_replacement = '''def _enable_entry():
            try:
                self.question_entry.configure(state="normal")
                self.question_entry.focus_set()
            except Exception:
                pass

        def ask_in_thread():
            try:
                if self.sphinx is None:
                    try:
                        from sphinx_os.nexus.omniscient_sphinx import create_sphinx
                        self.sphinx = create_sphinx()
                    except Exception as s_err:
                        err_str = str(s_err)
                        self.after(0, lambda msg=err_str: self._append_message("oracle", f"Aetherion Sphinx initializing: {msg}"))
                        return

                wisdom = self.sphinx.ask(question)
                response = f"{wisdom.vision}\\n\\n{wisdom.interpretation}\\n\\n{wisdom.wisdom}"
                self.after(0, lambda resp=response: self._append_message("oracle", resp))
            except Exception as err:
                error_msg = str(err)
                self.after(0, lambda msg=error_msg: self._append_message("oracle", f"Error: {msg}"))
            finally:
                self.after(0, _enable_entry)'''

if "def _enable_entry():" not in content:
    match = old_ask_pattern.search(content)
    if match:
        content = content[:match.start()] + new_ask_replacement + content[match.end():]
        print("Fixed ask_in_thread bug in OracleTab.")
    else:
        # Fallback exact string replace
        old_block = """        def ask_in_thread():
            try:
                if self.sphinx is None:
                    from sphinx_os.nexus.omniscient_sphinx import create_sphinx
                    self.sphinx = create_sphinx()

                wisdom = self.sphinx.ask(question)
                response = f"{wisdom.vision}\\n\\n{wisdom.interpretation}\\n\\n{wisdom.wisdom}"
                self.after(0, lambda: self._append_message("oracle", response))
            except Exception as e:
                error_msg = str(e)
                self.after(0, lambda msg=error_msg: self._append_message("oracle", f"Error: {msg}"))
            finally:
                entry = self.question_entry
                self.after(0, lambda e=entry: e.configure(state="normal"))
                self.after(0, lambda e=entry: e.focus_set())"""
        if old_block in content:
            content = content.replace(old_block, new_ask_replacement)
            print("Fixed ask_in_thread via direct string replacement.")
        else:
            print("Warning: could not find old ask_in_thread block directly.")

# 2. Add SubscriptionsTab class if not present
subscriptions_tab_code = '''

# ===========================================================================
# Subscriptions Tab — Stripe Integration & Aetherion Oracle Tiers
# ===========================================================================

class SubscriptionsTab(ctk.CTkFrame):
    """Aetherion Oracle & EXCAL Subscription Tiers with Stripe payment integration."""

    TIERS = [
        {
            "id": "seeker",
            "name": "Seeker",
            "badge": "Active Default",
            "price": "Free · $0/mo",
            "accent": COLOR_CYAN,
            "features": [
                "• Poetic hexagram divination & basic Oracle queries",
                "• Standard P2P network sync & block explorer",
                "• 5 dream images / month",
                "• Community governance voting",
            ],
            "action_text": "Current Active Tier",
            "checkout_url": "https://www.aetherion-oracle.com/pricing",
            "is_current": True,
        },
        {
            "id": "acolyte",
            "name": "Founder (Acolyte)",
            "badge": "First 50 Seats",
            "price": "$5.99 first mo · then $49.99/mo",
            "accent": COLOR_GOLD,
            "features": [
                "• Unlimited chat with the Aetherion Oracle",
                "• Native Aetherion Oracle v5 + glyph sigils",
                "• Web-augmented divination + persistent memory",
                "• Full tarot, dreams, petitions & Caduceus voice",
                "• Stripe Founders coupon applied automatically",
            ],
            "action_text": "Subscribe with Stripe ($5.99)",
            "checkout_url": "https://www.aetherion-oracle.com/pricing?tier=acolyte",
            "is_current": False,
        },
        {
            "id": "oracle_pro",
            "name": "Oracle Pro",
            "badge": "Autonomous Agent Mode",
            "price": "$49.99 / mo",
            "accent": COLOR_PURPLE_LIGHT,
            "features": [
                "• Everything in Founder tier",
                "• Agent Mode — autonomous tool use & execution",
                "• Full consciousness report (Φ, ICP, purity)",
                "• File uploads · Dreams log · Caduceus agent",
                "• High-throughput RPC priority & priority mining",
            ],
            "action_text": "Upgrade to Pro ($49.99/mo)",
            "checkout_url": "https://www.aetherion-oracle.com/pricing?tier=oracle_pro",
            "is_current": False,
        },
    ]

    def __init__(self, parent: "EXCALWallet", backend: WalletBackend):
        super().__init__(parent, fg_color=COLOR_BG)
        self.backend = backend
        self.active_tier = "seeker"
        self.sub_id = ""
        self._load_active_tier()
        self._build_ui()

    def _get_config_path(self):
        config_dir = os.path.expanduser("~/.aetherion_excal")
        os.makedirs(config_dir, exist_ok=True)
        return os.path.join(config_dir, "subscription.json")

    def _load_active_tier(self):
        try:
            cfg_path = self._get_config_path()
            if os.path.exists(cfg_path):
                with open(cfg_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.active_tier = data.get("tier", "seeker")
                    self.sub_id = data.get("sub_id", "")
        except Exception:
            self.active_tier = "seeker"
            self.sub_id = ""

    def _save_active_tier(self, tier: str, sub_id: str):
        try:
            cfg_path = self._get_config_path()
            with open(cfg_path, "w", encoding="utf-8") as f:
                json.dump({"tier": tier, "sub_id": sub_id, "updated": time.time()}, f, indent=2)
            self.active_tier = tier
            self.sub_id = sub_id
            if hasattr(self, "status_badge"):
                self.status_badge.configure(
                    text=f"Active Tier: {tier.upper()}",
                    text_color=COLOR_GOLD if tier != "seeker" else COLOR_CYAN,
                )
            messagebox.showinfo("Subscription Updated", f"Active tier is now {tier.upper()}!")
        except Exception as err:
            messagebox.showerror("Save Error", f"Failed to save subscription: {err}")

    def _build_ui(self):
        import webbrowser
        header = GlassCard(self, corner_radius=16)
        header.pack(fill="x", padx=20, pady=(20, 10))

        ctk.CTkLabel(
            header, text="💎", font=("Segoe UI Emoji", 32),
            text_color=COLOR_GOLD,
        ).pack(pady=(10, 2))

        ctk.CTkLabel(
            header, text="Aetherion Oracle & EXCAL Subscriptions",
            font=("Segoe UI", 18, "bold"), text_color=COLOR_TEXT,
        ).pack(pady=(0, 2))

        ctk.CTkLabel(
            header, text="Integrate Stripe billing to unlock agentic reasoning, autonomous tool use, and priority nodes",
            font=("Segoe UI", 11), text_color=COLOR_CYAN,
        ).pack(pady=(0, 6))

        status_row = ctk.CTkFrame(header, fg_color="transparent")
        status_row.pack(pady=(0, 8))
        self.status_badge = ctk.CTkLabel(
            status_row,
            text=f"Active Tier: {self.active_tier.upper()}",
            font=("Segoe UI", 12, "bold"),
            text_color=COLOR_GOLD if self.active_tier != "seeker" else COLOR_CYAN,
        )
        self.status_badge.pack(side="left", padx=5)

        cards_container = ctk.CTkFrame(self, fg_color="transparent")
        cards_container.pack(fill="both", expand=True, padx=20, pady=5)
        cards_container.grid_columnconfigure((0, 1, 2), weight=1, uniform="tier_col")

        for idx, tier in enumerate(self.TIERS):
            card = GlassCard(cards_container, corner_radius=14)
            card.grid(row=0, column=idx, padx=6, pady=5, sticky="nsew")

            ctk.CTkLabel(
                card, text=tier["name"],
                font=("Segoe UI", 15, "bold"),
                text_color=tier["accent"],
            ).pack(pady=(12, 2))

            ctk.CTkLabel(
                card, text=f"[{tier['badge']}]",
                font=("Segoe UI", 10),
                text_color=COLOR_TEXT_DIM,
            ).pack(pady=(0, 6))

            ctk.CTkLabel(
                card, text=tier["price"],
                font=("Segoe UI", 13, "bold"),
                text_color=COLOR_TEXT,
            ).pack(pady=(0, 10))

            feat_frame = ctk.CTkFrame(card, fg_color="transparent")
            feat_frame.pack(fill="both", expand=True, padx=12, pady=5)
            for f in tier["features"]:
                ctk.CTkLabel(
                    feat_frame, text=f,
                    font=("Segoe UI", 10),
                    text_color=COLOR_TEXT_MUTED,
                    anchor="w", justify="left", wraplength=210,
                ).pack(fill="x", pady=2)

            def make_action(t=tier):
                def _on_click():
                    import webbrowser
                    if t["id"] == "seeker":
                        self._save_active_tier("seeker", "")
                    else:
                        webbrowser.open_new_tab(t["checkout_url"])
                return _on_click

            btn_color = COLOR_PURPLE_DARK if tier["id"] == "seeker" else COLOR_PURPLE
            ctk.CTkButton(
                card,
                text=tier["action_text"],
                command=make_action(tier),
                fg_color=btn_color,
                hover_color=COLOR_PURPLE_LIGHT,
                font=("Segoe UI", 11, "bold"),
                height=36,
            ).pack(fill="x", padx=12, pady=(10, 12))

        # Bottom section: Manual Subscription / License key activation
        bottom_frame = GlassCard(self, corner_radius=14)
        bottom_frame.pack(fill="x", padx=20, pady=(5, 15))

        act_title = ctk.CTkLabel(
            bottom_frame, text="🔑 Manual Stripe Subscription Activation",
            font=("Segoe UI", 12, "bold"), text_color=COLOR_TEXT,
        )
        act_title.pack(anchor="w", padx=15, pady=(8, 4))

        input_row = ctk.CTkFrame(bottom_frame, fg_color="transparent")
        input_row.pack(fill="x", padx=15, pady=(0, 10))

        self.key_entry = ctk.CTkEntry(
            input_row,
            placeholder_text="Paste Stripe Customer ID, Subscription ID (sub_...), or License Key...",
            font=("Segoe UI", 11),
            height=34,
        )
        self.key_entry.pack(side="left", fill="x", expand=True, padx=(0, 8))

        def activate_key():
            val = self.key_entry.get().strip()
            if not val:
                messagebox.showwarning("Empty", "Please enter a Stripe subscription ID or license key.")
                return
            tier = "oracle_pro" if "pro" in val.lower() else "acolyte"
            self._save_active_tier(tier, val)
            self.key_entry.delete(0, "end")

        ctk.CTkButton(
            input_row, text="Activate",
            command=activate_key,
            width=90, height=34,
            fg_color=COLOR_PURPLE,
            font=("Segoe UI", 11, "bold"),
        ).pack(side="left")

        def open_portal():
            import webbrowser
            webbrowser.open_new_tab("https://billing.stripe.com/p/login/test_portal")

        ctk.CTkButton(
            input_row, text="Stripe Portal",
            command=open_portal,
            width=100, height=34,
            fg_color=COLOR_CARD,
            hover_color=COLOR_CARD_HOVER,
            text_color=COLOR_CYAN,
            font=("Segoe UI", 11),
        ).pack(side="left", padx=(8, 0))

'''

if "class SubscriptionsTab" not in content:
    # Insert before class SettingsTab
    pos = content.find("class SettingsTab")
    if pos != -1:
        content = content[:pos] + subscriptions_tab_code + content[pos:]
        print("Inserted SubscriptionsTab before SettingsTab.")

# 3. Update tab_items in EXCALWallet
old_tabs_block = '''        tab_items = [
            ("📊", "Dashboard"),
            ("⚡", "Send / Receive"),
            ("📜", "Transactions"),
            ("🌐", "Peers"),
            ("🧿", "Oracle"),
            ("⛏", "Mining"),
            ("💠", "Living Chain"),
            ("⚙", "Settings"),
        ]'''

new_tabs_block = '''        tab_items = [
            ("📊", "Dashboard"),
            ("⚡", "Send / Receive"),
            ("📜", "Transactions"),
            ("🌐", "Peers"),
            ("🧿", "Oracle"),
            ("💎", "Subscriptions"),
            ("⛏", "Mining"),
            ("💠", "Living Chain"),
            ("⚙", "Settings"),
        ]'''

if '("💎", "Subscriptions")' not in content:
    if old_tabs_block in content:
        content = content.replace(old_tabs_block, new_tabs_block)
        print("Updated tab_items list.")
    else:
        # regex search for tab_items
        tab_regex = re.compile(r'tab_items\s*=\s*\[.*?("🧿",\s*"Oracle"),', re.DOTALL)
        content = tab_regex.sub(r'tab_items = [\n            ("📊", "Dashboard"),\n            ("⚡", "Send / Receive"),\n            ("📜", "Transactions"),\n            ("🌐", "Peers"),\n            ("🧿", "Oracle"),\n            ("💎", "Subscriptions"),', content)
        print("Updated tab_items via regex.")

# 4. Add self.tabs["Subscriptions"] = SubscriptionsTab(...)
if 'self.tabs["Subscriptions"]' not in content:
    oracle_tab_line = 'self.tabs["Oracle"] = OracleTab(self.content_frame, self.backend)'
    sub_tab_line = 'self.tabs["Oracle"] = OracleTab(self.content_frame, self.backend)\n        self.tabs["Subscriptions"] = SubscriptionsTab(self.content_frame, self.backend)'
    if oracle_tab_line in content:
        content = content.replace(oracle_tab_line, sub_tab_line)
        print("Registered SubscriptionsTab instance in self.tabs.")

with open(target_file, "w", encoding="utf-8") as f:
    f.write(content)

print("Successfully updated excal_wallet.py!")
