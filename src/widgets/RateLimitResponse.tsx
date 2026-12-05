import { formatMs } from '../engine/format';
import { rateLimitResponse } from '../models/rate-limit/headers';
import type { RateLimitScenario } from '../models/rate-limit/scenario';
import type { RequestResult } from '../models/rate-limit/simulate';
import { HttpBlock } from './RequestView';
import styles from './Simulator.module.css';

/** The response the API sends for the selected request. */
export function RateLimitResponse({
  request,
  scenario,
  index,
}: {
  request: RequestResult;
  scenario: RateLimitScenario;
  index: number;
}) {
  const response = rateLimitResponse(request, scenario);
  const waited = request.allowed && request.delayMs > 0;
  return (
    <section className={styles.response} aria-label="Response for the selected request">
      <p className={styles.responseNote}>
        Request {index + 1}, at {(request.t / 1000).toFixed(2)} s.{' '}
        {waited
          ? `It waited ${formatMs(request.delayMs)} in the queue, then got this response.`
          : 'Select another request in the chart, or use the arrow keys, to see its response.'}
      </p>
      <HttpBlock title="Response" message={response} />
    </section>
  );
}
