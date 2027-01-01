import { useTitle } from "../lib/hooks";
import { Head } from "../ui/ui";
import { Conversation, NewChat } from "./chat";

export default function TutorPage() {
  useTitle("Tutor");
  return (
    <>
      <Head title="Ask the tutor" actions={<NewChat />}>Answers come from your Class 9 textbooks, with the page to read.</Head>
      <section className="panel talkpage" aria-label="Tutor"><Conversation autoFocus /></section>
    </>
  );
}
