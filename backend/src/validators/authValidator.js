const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegister(body) {
  const { name, email, password } = body || {};
  const errors = [];

  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedName) {
    errors.push('Name is required');
  } else if (normalizedName.length > 100) {
    errors.push('Name must not exceed 100 characters');
  }

  if (!normalizedEmail) {
    errors.push('Email is required');
  } else if (normalizedEmail.length > 255) {
    errors.push('Email must not exceed 255 characters');
  } else if (!EMAIL_REGEX.test(normalizedEmail)) {
    errors.push('Please provide a valid email address');
  }

  if (!rawPassword || !rawPassword.trim()) {
    errors.push('Password is required');
  } else if (rawPassword.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      name: normalizedName,
      email: normalizedEmail,
      password: rawPassword,
    },
  };
}

export function validateLogin(body) {
  const { email, password } = body || {};
  const errors = [];

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail) {
    errors.push('Email is required');
  } else if (!EMAIL_REGEX.test(normalizedEmail)) {
    errors.push('Please provide a valid email address');
  }

  if (!rawPassword) {
    errors.push('Password is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      email: normalizedEmail,
      password: rawPassword,
    },
  };
}
