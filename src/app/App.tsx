import { Route, Routes } from 'react-router';
import { HomePage } from '../pages/HomePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { SubjectPage } from '../pages/SubjectPage';
import { LessonPage } from '../player/LessonPage';
import { Layout } from './Layout';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path=":subjectId" element={<SubjectPage />} />
        <Route path=":subjectId/:lessonId" element={<LessonPage />} />
        <Route path=":subjectId/:lessonId/:stepParam" element={<LessonPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
