import type { RequestData } from '../content/schema';
import { Icon } from '../ui/Icon';
import styles from './Widgets.module.css';

type HttpMessage = NonNullable<RequestData['request']>;

export function HttpBlock({ title, message }: { title: string; message: HttpMessage }) {
  return (
    <figure className={styles.http}>
      <figcaption className={styles.httpTitle}>{title}</figcaption>
      <div className={styles.httpLines}>
        <div className={styles.httpStart}>{message.line}</div>
        {message.headers.map((header, i) => (
          <div key={i} className={styles.httpHeader} data-highlight={header.highlight || undefined}>
            <div>
              <span className={styles.httpName}>{header.name}</span>: {header.value}
            </div>
            {header.note && <div className={styles.httpNote}>{header.note}</div>}
          </div>
        ))}
        {message.body !== undefined && <div className={styles.httpBody}>{message.body}</div>}
      </div>
    </figure>
  );
}

/** Raw HTTP request and response, with annotated headers. */
export function RequestView({ data }: { data: RequestData }) {
  return (
    <div className={styles.request}>
      {data.request && <HttpBlock title="Request" message={data.request} />}
      {data.response && <HttpBlock title="Response" message={data.response} />}
      {data.verdict && (
        <p className={styles.verdict} data-allowed={data.verdict.allowed}>
          <Icon name={data.verdict.allowed ? 'check' : 'cross'} size={14} />
          <span>
            <span className={styles.visuallyHidden}>
              {data.verdict.allowed ? 'Allowed: ' : 'Blocked: '}
            </span>
            {data.verdict.text}
          </span>
        </p>
      )}
    </div>
  );
}
