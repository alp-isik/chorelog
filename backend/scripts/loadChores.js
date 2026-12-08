// Loads a ready-made chore list (data/choreLists.js) into the household of
// the person with this email, in the database that .env points to.
//   npm run load-chores -- <email> <starter|home> [--archive-others]
// --archive-others archives the household's active chores that are not on
// the list. They keep their logs and can be brought back.
const { Op } = require("sequelize");
const { sequelize, User, Group, Task } = require("../models");
const { addChoreList } = require("../services/choreList");
const { STARTER_CHORES, HOME_CHORES } = require("../data/choreLists");

const LISTS = { starter: STARTER_CHORES, home: HOME_CHORES };

async function main() {
  const [email, listName, flag] = process.argv.slice(2);
  const list = LISTS[listName];
  if (!email || !list || (flag !== undefined && flag !== "--archive-others")) {
    throw new Error(
      "Use: npm run load-chores -- <email> <starter|home> [--archive-others]",
    );
  }

  const user = await User.findOne({ where: { email } });
  if (!user || !user.groupId) {
    throw new Error(`${email} is not in a household.`);
  }
  const group = await Group.findByPk(user.groupId);

  const choreNames = list.flatMap((section) =>
    section.chores.map((chore) => chore.name),
  );

  const { added, archived } = await sequelize.transaction(async (t) => {
    let archived = 0;
    if (flag === "--archive-others") {
      [archived] = await Task.update(
        { isActive: false },
        {
          where: {
            groupId: group.id,
            isActive: true,
            name: { [Op.notIn]: choreNames },
          },
          transaction: t,
        },
      );
    }
    const added = await addChoreList(
      list,
      { groupId: group.id, userId: user.id },
      t,
    );
    return { added, archived };
  });

  console.log(`${group.name}: added ${added} chores, archived ${archived}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
