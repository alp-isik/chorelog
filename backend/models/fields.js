// Column rules that more than one model uses, so the same input gets the
// same check and the same message everywhere.
const { DataTypes } = require("sequelize");
const { MAX_INT, toWholeNumber } = require("../utils/wholeNumber");

// A name: text, spaces around it removed, not blank, and not too long.
// For households, categories, chores, options and usernames.
function nameField(column, label, maxLength) {
  return {
    type: DataTypes.STRING,
    allowNull: false,
    set(value) {
      // Trimmed before the checks run, so "   " counts as blank.
      this.setDataValue(column, typeof value === "string" ? value.trim() : value);
    },
    validate: {
      notNull: { msg: `${label} is required.` },
      isText(value) {
        if (typeof value !== "string" || value === "") {
          throw new Error(`${label} must be text, and not blank.`);
        }
      },
      len: {
        args: [1, maxLength],
        msg: `${label} must be 1 to ${maxLength} characters.`,
      },
    },
  };
}

// Points: a whole number from 0 up to the largest MySQL INT.
// Not isInt: it turns [5] into "5" and lets a list through.
function pointsField(label) {
  return {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      isPoints(value) {
        const points = toWholeNumber(value);
        if (points === null || points < 0 || points > MAX_INT) {
          throw new Error(`${label} must be a whole number from 0 to ${MAX_INT}.`);
        }
      },
    },
  };
}

module.exports = { nameField, pointsField };
