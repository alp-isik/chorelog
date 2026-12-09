// The name column of a household, category or chore. One rule for all
// three: text, spaces around it removed, not blank, and not too long.
const { DataTypes } = require("sequelize");

function nameField(label, maxLength) {
  return {
    type: DataTypes.STRING,
    allowNull: false,
    set(value) {
      // Trimmed before the checks run, so "   " counts as blank.
      this.setDataValue("name", typeof value === "string" ? value.trim() : value);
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

module.exports = nameField;
