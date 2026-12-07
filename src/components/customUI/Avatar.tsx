import { Avatar as MuiAvatar, type AvatarProps } from '@mui/material';

export default function Avatar({ alt, src, srcSet, children, ...props }: AvatarProps) {
  const initial = (src || srcSet) && alt ? Array.from(alt.trim())[0] : undefined;

  return (
    <MuiAvatar alt={alt} src={src} srcSet={srcSet} {...props}>
      {children ?? (initial ? <span className="avatar-initial">{initial}</span> : undefined)}
    </MuiAvatar>
  );
}
