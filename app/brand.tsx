import { brandIcon } from '../lib/app-icons';

export default function Brand() {
  return (
    <span className="brand">
      <img className="brand-mark" src={brandIcon} width={36} height={36} alt="" />
      daily<span>fuel</span>
      <i>.</i>
    </span>
  );
}
