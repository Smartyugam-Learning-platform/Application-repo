import { config } from "./class.config";
import Dashboard from "./pages/Dashboard";
import Subjects from "./pages/Subjects";
import ChapterMap from "./pages/ChapterMap";
import Lesson from "./pages/Lesson";
import AITutor from "./pages/AITutor";
import VoiceLearning from "./pages/VoiceLearning";
import Storybook from "./pages/Storybook";
import Playground from "./pages/Playground";
import Quiz from "./pages/Quiz";
import Results from "./pages/Results";
import Rewards from "./pages/Rewards";
import Progress from "./pages/Progress";

export const routes = {
  config,
  pages: {
    home: Dashboard,
    subjects: Subjects,
    map: ChapterMap,
    lesson: Lesson,
    tutor: AITutor,
    voice: VoiceLearning,
    storybook: Storybook,
    visual: Playground,
    quiz: Quiz,
    results: Results,
    rewards: Rewards,
    progress: Progress,
  },
};
