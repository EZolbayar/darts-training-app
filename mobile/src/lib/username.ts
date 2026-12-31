/** The server's username rule (backend/src/auth/auth.schemas.ts); a leading @ is dropped. */
export const USERNAME = /^@?[a-zA-Z0-9_]{3,20}$/;

export const USERNAME_RULE = 'Хэрэглэгчийн нэр 3-20 тэмдэгт: латин үсэг, тоо, доогуур зураас (_)';

/** As the server stores it: no @, lowercase. */
export const normalizeUsername = (value: string) => value.trim().replace(/^@/, '').toLowerCase();
