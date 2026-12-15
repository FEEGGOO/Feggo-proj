export default function Avatar({ user, size = 40, ring = false }) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  const initials = (user?.full_name || user?.username || "?").trim().slice(0, 1).toUpperCase();
  return (
    <span className={`avatar ${ring ? "ring" : ""}`} style={style}>
      {user?.profile_picture ? <img src={user.profile_picture} alt={user.username} /> : <b>{initials}</b>}
    </span>
  );
}
