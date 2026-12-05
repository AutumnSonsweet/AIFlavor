import { SAMPLES } from '../../src/samples/en';

/**
 * Everyday texts written for this project in the way people actually type:
 * plain, specific, uneven. The tests use them as stand-ins for human writing.
 * The meter itself was fitted on real texts from before 2022, kept out of the repo.
 */
export const EXTRA_HUMAN: readonly string[] = [
  'This week I mostly worked on the login page. On Tuesday we found out that password reset emails were not reaching some Outlook users. It took two days to track down, and the cause was a stray space in the email template. The fix went out Thursday and nobody has complained since. Next week I want to look at the sign-up flow and delete the old tracking code while I am in there.',
  "The noodle place is on the second floor above the market. It's hard to find, but it's worth finding. The broth is clear, the beef is cut thick, and they make their own chili oil. The owner doesn't say much, but if you eat fast he'll quietly top up your bowl. The only downside is that it closes at two, so dinner is out.",
  "The yogurt on the second shelf is mine and it's expired, so don't eat it. I brought your laundry in and left it folded on your bed. I'm at my parents' until Sunday night. Please water the plant by the window. The spare key is in the little bowl on the shoe rack.",
  "It started raining on my way home and I didn't have an umbrella, so I waited under the station awning for ten minutes. A kid next to me took off his raincoat and tried to give it to his mom. She wouldn't take it, and they went back and forth until the rain stopped. I laughed out loud and they both looked at me. I went home and made noodles with two eggs.",
  "Hi Mom, I made it. The drive was fine. My room has AC, and my roommate is from Ohio and already gave me half his beef jerky. The dining hall is cheaper than I expected. Twelve bucks gets you a real meal. Please stop staying up late on your phone. Everything's good here.",
  'When I learned to ride a bike, my dad ran behind me holding the seat. He said he would hold on the whole time. He let go almost right away, and I got halfway down the street before I noticed and fell over.\n\nYears later I taught my cousin the same way. She fell harder than I did, got up, and said, "You lied." I could not argue with that, so I bought her a popsicle. I guess it runs in the family now.',
];

export const HUMAN_SAMPLES: readonly string[] = [...SAMPLES.map((s) => s.text), ...EXTRA_HUMAN];
