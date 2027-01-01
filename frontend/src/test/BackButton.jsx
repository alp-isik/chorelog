// The Back button of the phone, for goBack in helpers.jsx. pressRef: it gets the step back.

import { useEffect } from 'react'
import { useNavigate } from 'react-router'

export default function BackButton({ pressRef }) {
  const navigate = useNavigate()

  useEffect(() => {
    pressRef.current = () => navigate(-1)
  }, [navigate, pressRef])

  return null
}
