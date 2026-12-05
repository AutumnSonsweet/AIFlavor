import type { Sample } from './types';

/** Original sample texts. Written for this project, not quoted from anywhere. */
export const SAMPLES: readonly Sample[] = [
  {
    id: 'sick',
    label: 'sick-day email',
    text: "Hi Dana,\n\nI woke up with a fever and a throat that feels like sandpaper, so I'm going to stay home today. I'll check email in case something urgent comes up, but I probably won't be much use on calls. The slides for Thursday are in the shared folder and Priya knows where everything is. I should be back tomorrow if the fever breaks.\n\nThanks,\nSam",
  },
  {
    id: 'apology',
    label: 'apology',
    text: "I'm sorry about last night. I said I'd be at your show by eight and I walked in during the last song. There's no good excuse. I lost track of time at work and then I missed the train. I know you'd been nervous about it for weeks, and I should have been there from the start. Can I take you to breakfast on Saturday? I want to hear how the first half went.",
  },
  {
    id: 'love',
    label: 'love note',
    text: "I'm not good at saying this stuff out loud, so I'm writing it down. I love the way you hum when you cook, even when you don't know the words. I love that you keep a list of every dog we meet on our walks. When you were sick last winter I made you that terrible soup, and you ate all of it anyway. I'd like to keep making you bad soup for a long time. If that sounds okay, text me a period.",
  },
  {
    id: 'post',
    label: 'social post',
    text: 'Went hiking this weekend. The sign at the bottom said two hours to the top. It took us four and a half. Halfway up a very fat orange cat was sitting on the steps like it owned them, so I paid the toll with half a granola bar. The view from the top was mostly fog. On the way down we found a stand selling the best peaches I have had all year. Legs are dead. Mood is great.',
  },
];
