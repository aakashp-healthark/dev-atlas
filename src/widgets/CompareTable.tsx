import type { Alternative, CompareData } from '../content/schema';
import { Inline } from '../engine/markdown';
import styles from './Widgets.module.css';

function AlternativesTable({ alternatives }: { alternatives: Alternative[] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Approach</th>
            <th scope="col">Pros</th>
            <th scope="col">Cons</th>
            <th scope="col">Use when</th>
          </tr>
        </thead>
        <tbody>
          {alternatives.map((alt) => (
            <tr key={alt.name}>
              <th scope="row">
                <Inline text={alt.name} />
              </th>
              <td>
                <ul className={styles.cellList}>
                  {alt.pros.map((pro, i) => (
                    <li key={i} data-tone="good">
                      <Inline text={pro} />
                    </li>
                  ))}
                </ul>
              </td>
              <td>
                <ul className={styles.cellList}>
                  {alt.cons.map((con, i) => (
                    <li key={i} data-tone="bad">
                      <Inline text={con} />
                    </li>
                  ))}
                </ul>
              </td>
              <td>
                <Inline text={alt.useWhen} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CompareTable({
  data,
  alternatives,
}: {
  data: CompareData;
  alternatives: Alternative[];
}) {
  if (data.source === 'alternatives') return <AlternativesTable alternatives={alternatives} />;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {data.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i} data-tone={row.tone}>
              {row.cells.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    <Inline text={cell} />
                  </th>
                ) : (
                  <td key={j}>
                    <Inline text={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
