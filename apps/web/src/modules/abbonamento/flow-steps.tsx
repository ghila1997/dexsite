/** I tre passi per abbonarsi: piano, dati di fatturazione, riepilogo. */
export function FlowSteps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="flow-steps" aria-label={`Passo ${step} di 3`}>
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= step ? "on" : undefined} />
      ))}
      <span>{step} di 3</span>
    </div>
  );
}
