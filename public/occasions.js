export const occasions = {
  "My birthday":
    "I am celebrating another year with my favourite people. If you want to bring a gift, here are a few things I would love. Keep your pick a surprise!",
  Wedding:
    "We are getting married! We put together this list for our first home and our adventures together. Feel free to choose a gift together.",
  Anniversary:
    "Another year together calls for a celebration. We chose a few things we can enjoy as a couple. We would love a note with your favourite memory of us.",
  Housewarming:
    "We have a new address! Help us make this place feel like home. Our list includes a few essentials and some little comforts.",
  Engagement:
    "We said yes! Join us in celebrating the start of our wedding plans. Here are a few ideas if you would like to mark the occasion.",
  "Baby shower":
    "We are getting ready to welcome our little one. We picked out things for the early days, from feeding time to bedtime.",
  "First birthday":
    "One whole year of firsts! We chose a few gifts for the next year of play, stories and discovery.",
  Graduation:
    "I made it to graduation! I would love to celebrate with the people who helped me get here. These picks are for my next chapter.",
  "New job":
    "I am starting a new role. Here are some things that would make the first days at work a little easier.",
  Farewell:
    "Before we say goodbye, I would love to share one more memory. My list has a few things I can take with me.",
  Retirement:
    "It is time for slower mornings and new hobbies. These are a few things I have been waiting to try.",
  "Valentine’s Day":
    "A little list for our day together. Pick something that reminds you of us, or leave me a note with an idea for our next date.",
  "Friendship Day":
    "Here is to the friends who show up, make me laugh and know my stories. I picked a few things we can enjoy together.",
  "Mother’s Day":
    "A day to celebrate Mum. These are a few of her favourite things. Join in on a group gift or choose a surprise of your own.",
  "Father’s Day":
    "A little thank you for Dad. We collected ideas for his hobbies and the things he enjoys on a day off.",
  Diwali:
    "Happy Diwali! We are celebrating with lights, sweets and family. Here are some ideas for our festive gift exchange.",
  Holi: "Happy Holi! Let us celebrate with colour, music and something sweet. These are my picks for our get-together.",
  "Raksha Bandhan":
    "For all the jokes, arguments and shared secrets. Here are a few Rakhi gift ideas to keep the surprise alive.",
  Eid: "Eid Mubarak! We are looking forward to sharing a meal and exchanging gifts. Here are some ideas for anyone choosing a surprise.",
  Christmas:
    "Here is my Christmas list. Choose a surprise for under the tree and add a note for Christmas morning.",
  "Secret Santa":
    "Hello, Santa! Here are some ideas for our gift exchange. Please stay within the group budget and keep your identity secret.",
  "New Year":
    "Here is to a fresh start. I picked out a few things to help with my plans for the coming year.",
  Onam: "Happy Onam! We look forward to a festive meal with people we love. These are our picks for the celebration.",
  Pongal:
    "Wishing everyone a happy Pongal. Here are a few ideas for celebrating the harvest and sharing something with family.",
};

export function excerpt(description = "") {
  const chars = Array.from(description.trim().replace(/\s+/g, " "));
  if (chars.length <= 100) return chars.join("");
  const preview = chars.slice(0, 99).join("").replace(/\s+\S*$/, "");
  return /[.!?]$/.test(preview) ? preview : preview + "…";
}
