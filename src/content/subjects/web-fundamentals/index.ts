import type { SubjectDefinition } from '../../registry';
import outline from './outline';

const webFundamentals: SubjectDefinition = {
  outline,
  /** One entry per written lesson. Lessons without an entry are shown as planned. */
  loaders: {
    cors: () => import('./03-web-security/cors'),
    'rate-limiting': () => import('./05-apis-backend/rate-limiting'),
  },
};

export default webFundamentals;
