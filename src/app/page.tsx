export default function Home() {
  return (
    <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '4rem 2rem' }}>
      <header style={{ textAlign: 'center', marginBottom: '4rem' }}>
        <h1 style={{ fontSize: '3rem', fontWeight: 800, marginBottom: '1rem' }}>
          🧠 AI Business Automation Blueprint
        </h1>
        <p style={{ fontSize: '1.25rem', color: '#94a3b8', maxWidth: '600px', margin: '0 auto' }}>
          The ultimate system to automate your business operations
          using AI, CRM, and workflow automation.
        </p>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '4rem' }}>
        {features.map((feature) => (
          <FeatureCard key={feature.title} {...feature} />
        ))}
      </section>

      <section style={{ textAlign: 'center', padding: '3rem', background: '#1e293b', borderRadius: '1rem' }}>
        <h2 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Ready to automate?</h2>
        <p style={{ color: '#94a3b8', marginBottom: '2rem' }}>
          Get started with the blueprint and transform your business operations.
        </p>
        <a
          href="https://venius.nl/bedrijfsautomatisering"
          style={{
            display: 'inline-block',
            padding: '0.75rem 2rem',
            background: '#6366f1',
            color: 'white',
            borderRadius: '0.5rem',
            fontWeight: 600,
            fontSize: '1.1rem',
            transition: 'background 0.2s',
          }}
        >
          Learn More at Venius →
        </a>
      </section>
    </main>
  );
}

function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div style={{
      padding: '1.5rem',
      background: '#1e293b',
      borderRadius: '0.75rem',
      border: '1px solid #334155',
      transition: 'border-color 0.2s',
    }}>
      <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>{icon}</div>
      <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>{title}</h3>
      <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>{description}</p>
    </div>
  );
}

const features = [
  {
    icon: '🎯',
    title: 'Lead Management',
    description: 'Capture, score, and route leads automatically. Never miss a potential customer again.',
  },
  {
    icon: '🤖',
    title: 'AI Agents',
    description: 'Deploy intelligent agents for customer support, lead qualification, and content generation.',
  },
  {
    icon: '📄',
    title: 'Invoice Automation',
    description: 'Generate invoices, send reminders, and track payments — all on autopilot.',
  },
  {
    icon: '💬',
    title: 'Multi-Channel Communication',
    description: 'Email, WhatsApp, and chat — unified inbox with AI-powered responses.',
  },
  {
    icon: '⚡',
    title: 'Workflow Engine',
    description: 'Build custom automations with triggers, conditions, and actions. Your own Zapier.',
  },
  {
    icon: '📊',
    title: 'Real-time Analytics',
    description: 'Pipeline dashboards, revenue forecasting, and team performance metrics.',
  },
];
