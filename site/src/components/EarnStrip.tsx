import { formatINR } from '@/lib/pricing';

const zero = formatINR(0);

const facts = [
  {
    figure: zero,
    title: `You pay us ${zero}`,
    body: 'No booking fee. No service fee. Nothing is added to your bill.',
  },
  {
    figure: '₹ = ₹',
    title: 'Same price as booking direct',
    body: 'You pay the hotel, the cab and the guide their normal price. Check any of them yourself.',
  },
  {
    figure: '5–10%',
    title: 'We earn 5–10% from partners',
    body: 'Hotels and partners pay us for sending guests. Every trip shows the exact rupee amount.',
  },
];

// The money promise, set out like a bill: one surface, three lines parted by lane dashes, the figure first.
export function EarnStrip() {
  return (
    <section id="how-we-earn" aria-labelledby="how-we-earn-heading" className="section">
      <div className="container-road lg:grid lg:grid-cols-[1fr_2fr] lg:items-start lg:gap-x-[var(--split-gap)]">
        <h2 id="how-we-earn-heading" className="h-section">
          Partners pay us. You never do.
        </h2>

        <ul className="panel mt-6 px-5 py-1 sm:px-8 sm:py-2 lg:mt-0">
          {facts.map((fact, i) => (
            <li key={fact.title}>
              {i > 0 && <div className="lane" />}
              <div className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-[10rem_1fr] sm:items-center sm:gap-8 sm:py-8">
                {/* The figure repeats what the heading says, so screen readers skip it. The first is the rupee-zero tag. */}
                <span aria-hidden="true" className="price text-price">
                  {i === 0 ? <span className="tag-zero">{fact.figure}</span> : fact.figure}
                </span>
                <div>
                  <h3 className="h-title">{fact.title}</h3>
                  <p className="mt-2">{fact.body}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
