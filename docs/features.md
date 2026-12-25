# What the app does

Every feature, with its small rules. The short version is in the [README](../README.md), and the reasons are in [decisions.md](decisions.md).

## Chores (tab 1)

- **Log with one tap** on the round check. It fills, and the points rise from it. The three dots next to it are for an amount, a note, yesterday or an earlier day, up to 30 days back.
- **Undo** shows in the row for 8 seconds, and then says "Removed Vacuum, -4 pts". For the rest of the day it is in the log sheet and on the page of the chore: "You logged it at 18:16".
- **See what is done already.** A chore of today says who did it: "You, 18:16", or "3× today: Linn 2, Jonas 1". When two people log the same chore, the message says so. A tap on the tab that is open loads it again, on every tab, and shows what the others logged since.
- **Your usual chores on top:** the 6 you log most, each in the same place from visit to visit. In your first days it is "Usual at home".
- **Pick what shows**, in the row over the chores that swipes sideways: all, one category, or "Not done in a while" with the oldest first and the never logged ones at the end. **Search** finds chores, the names on their lists and categories.
- **The points note** shows everyone's share. A tap opens Points. In the first 3 days of a month it also says who won the last one: "Nora won December". Until your first log, it says how to log, in the place of the names.
- **A chore worth 0 points** is only counted, like the gym.

## Dinner and other lists

- **Dinner in two taps.** The check of "Make dinner" shows kinds, such as Pasta, Pizza or Soup and noodles. A tap opens the dishes of that kind: tap one, or "Just pasta". Each dish says when it was last made: "Carbonara yesterday". At most 8 kinds show. The rest are under "More", and a kind that nobody makes goes there by itself.
- **Nobody sorts a dish.** A new one goes under the kind where you add it, or its words place it, in English and Norwegian ("Fiskesuppe" is a soup). With no clear word it goes under Other.
- **Other chores with a list** (Push, Pull, Legs) open the same sheet: one tap on a name logs it. "Your own" adds a name, and the gym, breakfast and lunch have ideas.
- **The pencil in the sheet (admins)** renames a name, moves it to another kind, gives it its own points or removes it.

## Points (tab 2)

- **The race:** a podium, and everyone's points and streak in the period you pick. A tap on a person opens their streak, their prizes and their top 3 chores.
- **Your streak:** the days in a row with a log, with the last 7 days. Today does not break it until the day is over.
- **Prizes** for 5, 10, 20, 50, 100 and 365 days in a row, with a bar to the next one.
- **Past winners:** who had the most points in each month that is over.

## Stats (tab 3)

- **Every log, day by day**, of everyone or of one person, and of all months or one of them, in a row that swipes sideways. The pencil turns on edit mode: then the logs that you may remove show a trash can, which asks first. A wrong one of your own: remove it, tap "Log it again", and only change what was wrong. On the same day it keeps its time.
- **See how often** each chore was done, with bars in the colors of the people. One line compares the total with the period before, up to the same moment.
- **A page for each chore**, also from its name on Chores: your log of today with Undo, who did it last, the last 10 days, and for the period you pick: each person's share, what it was and who did it, and the logs. "Pasta 8×" has "Nora 5, Elias 3" under it, also for each dish, for Push, Pull and Legs, and for the logs with no name. When one person did it all, that line is not there.

A period is always one of the same six: all time, this year, month or week, today, or any range of days.

## People (tab 4)

- **You on top**, with one of 8 colors. It is yours in the points, the bars and the logs.
- **Everyone at home with their role.** A tap on a person opens what you can do, right under the name. The owner makes admins and hands the household over. Admins remove members, and then the invite code changes by itself.
- **Invite someone (admins)** with a link or an 8-character code. Who opens the link sees whose household it is, makes an account or logs in, and taps **Join household**. A new code stops the old one.
- **Settings, behind the gear:** your name, email and password, log out here or everywhere, delete your account. The household's name and time zone, and leaving it. When the last person goes, the household is deleted with all its logs, and the app says so before. Without a household, the account can be deleted on the page to start or join one.

## Your account and your data

- **"Forgot your password?"** on the page to log in, and in the settings: a mail with a link to pick a new one. It works once, for 30 minutes, and logs out your other phones.
- **"What ChoreLog stores about you"**, on the page to make an account and in the settings: what is stored, who sees it, for how long, and how to see, fix and delete it.

## A trial, without an account

- **"Try it without an account"**, on the pages to make an account and to log in, opens a household with three invented people and 5 weeks of logs. You are Nora, its owner, and can change everything in it. Each visitor gets their own.
- **It is deleted after a day**, with everything in it. A note over every page says when, and has the way to an account of your own, which starts empty.
- **What needs an account is not there:** an email, a password and an invite.

## Setting up the chores (admins)

- **Start with 22 common chores**, and with "Feed the pet" and "Walk the dog" for a pet. "Add a chore" is at the end of the list.
- **Edit mode**, with the pencil on Chores: edit and archive a chore, and add, edit and delete categories. The row over the list then has all of them, the archived chores, the ones with no points, and the ones not done in a while.
- **A picture for each category.** The app picks one of 52 by the words in the name, or an admin picks one.

## Everywhere

- **Nothing twice, nothing lost.** A double tap logs once, and a second try after a lost connection too. A log that is still on its way is known on every page, after a reload and in another tab. After 15 seconds with no answer, the app says so. A sheet with typed text asks before it closes.
- **A wrong field says what is wrong**, right under it, and the focus goes there. The words go when the field is right.
- **You are told when something is taken away:** "You are not in Flat 4B any more", or not an admin, also when you open the app a day later. When a change was refused for it, the app says that it was not saved.
- **A log without internet says it.** "Not logged: no connection." stays under the chore, also when the internet is back, after another tab or a reload, until "Try again" works. The log sheet opens with what it holds. If the log got there and only the answer was lost, the app finds that out and says "Logged". It keeps the time of your first tap, so one from yesterday still counts for yesterday. The app never sends it by itself.
- **Other words about a lost connection go away** when the phone is online again or the next change works.
- **Light and dark**, from the phone's setting or the button in the header.
- **Small phones and large text.** Everything fits a 320 px screen and 200% text, with no sideways scrolling.
- **Full screen from the Home Screen**, with its own icon.
