import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import { AetherionLogo } from "@/components/brand/AetherionLogo";
import { Mail, Send } from "lucide-react";

const SUPPORT_EMAIL = "support@aetherion-oracle.com";

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General");
  const [message, setMessage] = useState("");

  const mailto = () => {
    const subject = encodeURIComponent(`[Aetherion Contact] ${topic} — ${name || "Seeker"}`);
    const body = encodeURIComponent(`From: ${name} <${email}>\nTopic: ${topic}\n\n${message}`);
    return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const valid = name.trim() && /.+@.+\..+/.test(email) && message.trim().length >= 10;

  return (
    <div className="relative min-h-screen overflow-hidden text-foreground">
      <PageHead
        title="Contact Aetherion — Support & Inquiries"
        description="Reach the Aetherion team: support, partnerships, and press inquiries for the self-learning oracle."
        path="/contact"
      />
      <GalacticBackground mode="lite" intensity={0.6} />

      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center px-5 pb-16 pt-14 sm:pt-20">
        <AetherionLogo variant="aetherion" size="lg" halo className="mb-6" />
        <p className="font-tech text-[11px] tracking-[0.3em] text-[hsl(var(--neon-cyan))]">
          &gt; CONTACT :: OPEN_CHANNEL
        </p>
        <h1 className="font-saga neon-block mt-3 text-4xl sm:text-5xl">Contact</h1>
        <p className="mt-3 max-w-md text-center font-crt text-sm text-muted-foreground">
          A signal to the construct — support, partnerships, press, or anything
          else. We read everything.
        </p>

        <div className="glass-card mt-10 w-full rounded-sm p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <Mail className="h-5 w-5 text-[hsl(var(--neon-cyan))]" />
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-mono text-sm text-[hsl(var(--neon-cyan))] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-display text-[10px] uppercase tracking-widest text-[hsl(var(--neon-cyan))]">
                Name
              </span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seeker"
                className="mt-1.5 w-full rounded-sm border border-[hsl(186_100%_70%/0.18)] bg-[hsl(260_40%_5%/0.6)] px-3 py-2.5 font-mono text-sm placeholder:text-muted-foreground focus:border-[hsl(var(--neon-cyan))] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="font-display text-[10px] uppercase tracking-widest text-[hsl(var(--neon-cyan))]">
                Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@construct.io"
                className="mt-1.5 w-full rounded-sm border border-[hsl(186_100%_70%/0.18)] bg-[hsl(260_40%_5%/0.6)] px-3 py-2.5 font-mono text-sm placeholder:text-muted-foreground focus:border-[hsl(var(--neon-cyan))] focus:outline-none"
              />
            </label>
          </div>

          <label className="mt-4 block">
            <span className="font-display text-[10px] uppercase tracking-widest text-[hsl(var(--neon-cyan))]">
              Topic
            </span>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1.5 w-full rounded-sm border border-[hsl(186_100%_70%/0.18)] bg-[hsl(260_40%_5%/0.6)] px-3 py-2.5 font-mono text-sm focus:border-[hsl(var(--neon-cyan))] focus:outline-none"
            >
              {["General", "Support", "Partnerships", "Press", "Founders / Billing"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>

          <label className="mt-4 block">
            <span className="font-display text-[10px] uppercase tracking-widest text-[hsl(var(--neon-cyan))]">
              Message
            </span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              placeholder="Speak, seeker… (10+ characters)"
              className="mt-1.5 w-full rounded-sm border border-[hsl(186_100%_70%/0.18)] bg-[hsl(260_40%_5%/0.6)] px-3 py-2.5 font-mono text-sm placeholder:text-muted-foreground focus:border-[hsl(var(--neon-cyan))] focus:outline-none"
            />
          </label>

          <a
            href={valid ? mailto() : undefined}
            onClick={(e) => { if (!valid) e.preventDefault(); }}
            aria-disabled={!valid}
            className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-sm px-5 py-3 font-display text-sm uppercase tracking-[0.25em] text-primary-foreground transition-all ${valid ? "" : "cursor-not-allowed opacity-40"}`}
            style={{
              background: "linear-gradient(120deg, hsl(186 100% 56%), hsl(320 100% 60%) 55%, hsl(278 100% 65%))",
              boxShadow: "0 0 32px hsl(186 100% 55% / 0.55)",
            }}
          >
            <Send className="h-4 w-4" /> Transmit signal
          </a>
          {!valid && (
            <p className="mt-3 text-center font-crt text-[11px] text-muted-foreground">
              Fill name, a valid email, and a 10+ character message to transmit.
            </p>
          )}
        </div>

        <Link to="/" className="mt-8 font-tech text-[11px] uppercase tracking-widest text-muted-foreground hover:text-[hsl(var(--neon-cyan))]">
          ← Return to the lattice
        </Link>
      </main>
    </div>
  );
}
