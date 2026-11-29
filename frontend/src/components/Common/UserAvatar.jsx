import React from 'react';

/**
 * Clean helper to extract the short form of the user's name
 * e.g. "Tahmidur Rahman (Patient)" -> "Tahmidur"
 * e.g. "Dr. Farhana Ahmed" -> "Dr. Farhana"
 * e.g. "Prof. Dr. A.B.M. Golam Robbani" -> "Dr. Robbani"
 * e.g. "Platform Super Admin" -> "Admin"
 */
export function getUserShortName(user) {
  if (!user || !user.name) return 'User';
  const cleaned = String(user.name).replace(/\s*\([^)]*\)/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'User';

  if (user.role === 'super_admin' || cleaned.toLowerCase().includes('super admin')) {
    return 'Admin';
  }

  // Doctor or Professor
  const isDoc = /^(dr\.?|prof\.?)/i.test(parts[0]);
  if (isDoc) {
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1]}`;
    }
    return cleaned;
  }

  // Bangladeshi prefix like Md. / Mst.
  if (/^(md\.?|mohammed|muhammad|mst\.?|most\.?)$/i.test(parts[0]) && parts.length > 1) {
    return parts[1];
  }

  return parts[0];
}

/**
 * Male Shape SVG Avatar Silhouette
 */
export function MaleAvatarShape({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'block', flexShrink: 0, borderRadius: '50%' }}
      aria-label="Male Avatar"
    >
      {/* Background circle */}
      <circle cx="18" cy="18" r="18" fill="#ccfbf1" />
      {/* Short neat masculine hair */}
      <path
        d="M10.5 13.5C10.5 8 13.5 6 18 6C22.5 6 25.5 8 25.5 13.5C24.5 11 22 9.5 18 9.5C14 9.5 11.5 11 10.5 13.5Z"
        fill="#0f766e"
      />
      {/* Face */}
      <ellipse cx="18" cy="14.5" rx="5.5" ry="6" fill="#14b8a6" />
      {/* Neck */}
      <rect x="16" y="20" width="4" height="3.5" rx="1" fill="#0d9488" />
      {/* Broad Masculine Shoulders & Collar */}
      <path
        d="M7 32C7 26 11.5 23 18 23C24.5 23 29 26 29 32V36H7V32Z"
        fill="#0d9488"
      />
      <path
        d="M18 27L15 23H21L18 27Z"
        fill="#f0fdfa"
        opacity="0.9"
      />
    </svg>
  );
}

/**
 * Female Shape SVG Avatar Silhouette
 */
export function FemaleAvatarShape({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'block', flexShrink: 0, borderRadius: '50%' }}
      aria-label="Female Avatar"
    >
      {/* Background circle */}
      <circle cx="18" cy="18" r="18" fill="#ffe4e6" />
      {/* Long feminine hair flowing down */}
      <path
        d="M10 16C10 9.5 13 6 18 6C23 6 26 9.5 26 16C27 21.5 25.5 25.5 25 26.5C24 23 24 18 24 18C21.5 20.5 14.5 20.5 12 18C12 18 12 23 11 26.5C10.5 25.5 9 21.5 10 16Z"
        fill="#e11d48"
      />
      {/* Face */}
      <ellipse cx="18" cy="14.5" rx="5" ry="5.5" fill="#fb7185" />
      {/* Feminine hair fringe/bangs */}
      <path
        d="M12.5 13C13.5 9.5 15.5 8 18 8C20.5 8 22.5 9.5 23.5 13C21.5 10.5 19 10 17 11C15 12 13.5 12.5 12.5 13Z"
        fill="#be123c"
      />
      {/* Slender neck */}
      <rect x="16.5" y="20" width="3" height="3.5" rx="1" fill="#e11d48" />
      {/* Soft Feminine Shoulders & Dress */}
      <path
        d="M8.5 32C8.5 26.5 12.5 23.5 18 23.5C23.5 23.5 27.5 26.5 27.5 32V36H8.5V32Z"
        fill="#e11d48"
      />
      <path
        d="M18 26.5C16.5 26.5 15.5 25 15.5 23.5H20.5C20.5 25 19.5 26.5 18 26.5Z"
        fill="#fff1f2"
        opacity="0.95"
      />
    </svg>
  );
}

/**
 * Primary User Avatar Component:
 * 1. If user has uploaded image, renders <img>
 * 2. If NO image uploaded:
 *    - If gender is 'female' (or female name): renders FemaleAvatarShape
 *    - If gender is 'male' (or default): renders MaleAvatarShape
 */
export default function UserAvatar({ user, size = 32, className = '' }) {
  const [imgError, setImgError] = React.useState(false);
  const avatarUrl = user?.avatar || user?.profile_picture || user?.imageUrl;

  React.useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgError) {
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          overflow: 'hidden',
          flexShrink: 0,
          border: '1.5px solid rgba(13, 124, 110, 0.25)',
          background: '#f8fafc'
        }}
      >
        <img
          src={avatarUrl}
          alt={user?.name || 'User'}
          onError={() => setImgError(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }

  // Determine gender
  const rawGender = String(user?.gender || '').toLowerCase().trim();
  const rawName = String(user?.name || '').toLowerCase();

  const isFemale =
    rawGender === 'female' ||
    rawGender === 'f' ||
    rawGender === 'woman' ||
    /\b(farhana|nusrat|sadia|aisha|fatima|salma|razia|tasnim|mrs\.|ms\.|miss|begum|khatun|akter|sultana)\b/i.test(rawName);

  if (isFemale) {
    return <FemaleAvatarShape size={size} className={className} />;
  }

  return <MaleAvatarShape size={size} className={className} />;
}

