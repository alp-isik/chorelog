# Devlog

ChoreLog is a phone app for the chores of a household: log a chore with one tap, and see who did what. This is the road from an API with no pages to the app of now.

## The API first (July to December 2)

ChoreLog is a rebuild of an older PHP chore app from our household. It began as an API only: accounts, households, chores and logs. An early version stopped you from logging the same chore twice in a short time. That went away again, because the app trusts people: a dog eats twice a day.

## An app in one day (December 8 to 10)

The first frontend came in one day: log in, start or join a household, log chores and see the points. A household has one owner, admins and members, so a kid who is a member can't take over.

A home shares one internet address, and that was a trap. A limit on wrong passwords per address would let one kid who guesses codes lock everyone out. So the limit counts per person.

![The first look: a plain list of chores with a blue Log button on each row](images/2026-12-10-first-look.webp)

## Paint, color and one Chores page (December 16 to 19)

The pages got small painted pictures, such as a cat that stretches by day and sleeps at night. Two rounds of drawings in code came first, and missed the softness of a watercolor. Each person picks a color, and the points, bars and logs have it at once.

The separate page to manage chores went away: admins now set them up in the list where everyone logs them. A Stats page shows who did what, day by day.

![The Chores page with its cat, a pinned note with the points, and a color for each person](images/2026-12-19-painted-look.webp)

## Fewer taps (December 22)

This part came from trying the app with only a task card: start a home, join it, and log three things late at night. Twenty buttons that all said "Log" made the page loud, so a round check took their place. To fix a wrong log an hour later took 4 taps, and now 2.

Dinner was the hardest list. After 8 dishes it was too long, so it now shows kinds first, such as Pasta and Pizza, with the dishes one tap deeper. Points became a race with a podium, streaks and prizes.

## Sure what is logged (December 23)

With a slow server, a second tap could make a second log, and a reload could lose the first one without a word. Now a log is kept on the phone before it goes out. Each one has an id of its own, so a second try never counts twice. The app says "Not logged" only when no answer can come any more.

Choices that hid behind a small button became a row that swipes sideways, because nobody saw what there was to pick. What comes next is in the [plan](../PLAN.md).

![The look of now: Chores by day, one month on Stats by night, and a person that is open on People](images/2026-12-23-easier-pages.webp)
