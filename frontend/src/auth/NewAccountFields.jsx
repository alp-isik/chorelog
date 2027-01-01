// The name, the email and the password of a new account. checkNewAccount (accountChecks.js) checks
// them.

import { MAX_USERNAME, MIN_PASSWORD } from '../api/limits'
import FormField from '../components/FormField'

// account: { username, email, password }. onChange gets all three. error: of the form. emailTaken:
// what to do when the email has an account already.
export default function NewAccountFields({ account, onChange, error, emailTaken }) {
  const set = (field) => (event) => onChange({ ...account, [field]: event.target.value })

  return (
    <>
      <FormField
        label="Your name"
        field="name"
        error={error}
        autoComplete="nickname"
        required
        maxLength={MAX_USERNAME}
        value={account.username}
        onChange={set('username')}
      />
      <FormField
        label="Email"
        field="email"
        error={error}
        type="email"
        autoComplete="email"
        required
        value={account.email}
        onChange={set('email')}
      >
        {error?.field === 'email' && error.isTaken && emailTaken}
      </FormField>
      <FormField
        label={`Password (at least ${MIN_PASSWORD} characters)`}
        field="password"
        error={error}
        type="password"
        autoComplete="new-password"
        required
        value={account.password}
        onChange={set('password')}
      />
    </>
  )
}
