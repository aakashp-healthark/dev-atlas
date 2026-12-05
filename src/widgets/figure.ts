/** What the player hands a lesson's live figure. */
export interface FigureProps {
  /** A partial scenario for the figure's model. The figure fills in the defaults. */
  input: Record<string, unknown>;
  /** Settings the reader may change at this step. */
  controls: string[];
  /** Called with a complete scenario when the reader changes a setting. */
  onChange: (next: Record<string, unknown>) => void;
  /** Figure number and one-sentence caption. */
  caption: { number: string; text: string };
}
