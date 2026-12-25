// The new password, typed twice: in the settings, and after a link for a forgotten one. newPassword
// is { password, again }, and error the one of the form.

import FormField from '../components/FormField'
import { MIN_PASSWORD } from './accountChecks'

export default function NewPasswordFields({ newPassword, onChange, error }) {
  const fieldProps = (name) => ({
    field: name,
    error,
    type: 'password',
    autoComplete: 'new-password',
    required: true,
    value: newPassword[name],
    onChange: (event) => onChange({ ...newPassword, [name]: event.target.value }),
  })

  return (
    <>
      <FormField
        label={`New password (at least ${MIN_PASSWORD} characters)`}
        {...fieldProps('password')}
      />
      <FormField label="New password again" {...fieldProps('again')} />
    </>
  )
}
