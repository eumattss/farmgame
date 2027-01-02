import type {
  BuildShopCategoryId,
  BuildShopIconId,
} from "../data/buildings/build_shop_catalog";

/**
 * Ícone de Construir/Loja: planta baixa estilizada com lápis de desenho.
 */
export function ShopCornerIcon({ size = 26 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {/* Folha de planta baixa */}
      <rect x="4" y="6" width="20" height="20" rx="2.8" fill="#dbeafe" stroke="#1e40af" strokeWidth="1.8" />
      {/* Paredes internas da planta */}
      <path d="M4 15H14V6M14 15V26M14 19H24" stroke="#2563eb" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 15V13.2M18.5 19H20.5" stroke="#dbeafe" strokeWidth="2.2" strokeLinecap="round" />
      {/* Lápis inclinado desenhando */}
      <g transform="translate(21 15) rotate(38)">
        <rect x="-2.2" y="-9" width="4.4" height="12.5" rx="1" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
        <rect x="-2.2" y="-9.4" width="4.4" height="2.6" rx="0.8" fill="#f87171" stroke="#78350f" strokeWidth="1.2" />
        <path d="M-2.2 3.5L0 7.6L2.2 3.5H-2.2Z" fill="#fde68a" stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M-0.7 6.1L0 7.6L0.7 6.1H-0.7Z" fill="#374151" />
      </g>
    </svg>
  );
}

export function EditMoveIcon({ size = 16 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 2.5V17.5M2.5 10H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7.5 5L10 2.5L12.5 5M7.5 15L10 17.5L12.5 15M5 7.5L2.5 10L5 12.5M15 7.5L17.5 10L15 12.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RotateBuildingIcon({ size = 16 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M15.8 9.2A5.8 5.8 0 1 1 13.5 4.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M13.5 2.4V5.6H10.3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SellCornerIcon({ size = 20 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill="#3f8f45" stroke="#245c2a" strokeWidth="1.6" />
      <rect x="5" y="8" width="14" height="8" rx="1.2" stroke="#bbf7d0" strokeWidth="1.1" />
      <circle cx="12" cy="12" r="2.3" fill="#dcfce7" />
    </svg>
  );
}

export function WorkersCornerIcon({ size = 22 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 19C4.5 15.8 7.5 14 12 14C16.5 14 19.5 15.8 19.5 19" fill="#4b7f43" stroke="#294c24" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="9.8" r="3.4" fill="#f4c7a1" stroke="#5c3a21" strokeWidth="1.5" />
      <path d="M6.5 7.8H17.5" stroke="#b58324" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8.5 7.5C8.8 5.2 10.2 4.2 12 4.2C13.8 4.2 15.2 5.2 15.5 7.5H8.5Z" fill="#ebc568" stroke="#8a6012" strokeWidth="1.4" />
    </svg>
  );
}

export function StarXpIcon({ size = 14 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.2L12.3 6.9L17.5 7.6L13.7 11.2L14.6 16.4L10 13.9L5.4 16.4L6.3 11.2L2.5 7.6L7.7 6.9L10 2.2Z"
        fill="#fde047"
        stroke="#b45309"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TasksChecklistIcon({ size = 15 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="14" height="14" rx="3.5" fill="#e6f4e7" stroke="#2f7034" strokeWidth="1.5" />
      <path d="M6.8 10.1L9.1 12.4L13.5 7.6" stroke="#2f7034" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WorkerRoleBadgeIcon({
  role,
  size = 28,
}: {
  readonly role: "farmhand";
  readonly size?: number;
}) {
  void role;
  return <WorkersCornerIcon size={size - 2} />;
}

export function DemolishCornerIcon({ size = 22 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M6 22L18 10" stroke="#7c4f2b" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M15 5L23 13L19 16.5L11.5 9L15 5Z" fill="#94a3b8" stroke="#334155" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M18 20L23 25M23 20L18 25" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SunClockIcon({ size = 22 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="5.5" fill="#fbbf24" stroke="#b45309" strokeWidth="1.8" />
      <path d="M12 2.5V4.8M12 19.2V21.5M2.5 12H4.8M19.2 12H21.5M5.3 5.3L6.9 6.9M17.1 17.1L18.7 18.7M18.7 5.3L17.1 6.9M6.9 17.1L5.3 18.7" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function MoonClockIcon({ size = 22 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18.5 14.5A6.8 6.8 0 0 1 9.5 5.5a6.8 6.8 0 1 0 9 9Z" fill="#fde68a" stroke="#6366f1" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="#fef3c7" />
    </svg>
  );
}

export function StorageHudIcon({ size = 22 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="18" width="16" height="3.5" rx="1" fill="#8b7e70" />
      <rect x="6" y="9" width="12" height="9.5" fill="#efe7d6" stroke="#5c3d22" strokeWidth="1.7" />
      <path d="M6 12.5H18M6 15.8H18" stroke="#7c8791" strokeWidth="1.5" />
      <path d="M4.8 9.5L12 3.5L19.2 9.5H4.8Z" fill="#d95343" stroke="#5c3d22" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

export function LockBadgeIcon({ size = 20 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="5" y="10.5" width="14" height="10.5" rx="3" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
      <circle cx="12" cy="15.5" r="1.7" fill="#78350f" />
    </svg>
  );
}

export function TruckTagIcon({ size = 14 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2" y="6" width="10" height="7" rx="1" fill="#e7e3d8" stroke="#1e40af" strokeWidth="1.4" />
      <path d="M12 8H16L18 10.5V13H12V8Z" fill="#60a5fa" stroke="#1e40af" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="5.5" cy="14.5" r="2" fill="#1e3a8a" />
      <circle cx="14.5" cy="14.5" r="2" fill="#1e3a8a" />
    </svg>
  );
}

export function CategoryIcon({ id }: { readonly id: BuildShopCategoryId }) {
  if (id === "agriculture") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" fill="#9b6a3e" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5 8H15M5 12H15" stroke="#e8c89e" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "buildings") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M3 9.5L10 3.5L17 9.5V16.5H3V9.5Z" fill="#f4ebd6" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M3 9.5L10 3.5L17 9.5" stroke="#c94a38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="8.2" y="11.5" width="3.6" height="5" fill="#7c4f2b" />
      </svg>
    );
  }
  if (id === "fleet") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="8" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="6.5" cy="14" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="14.5" cy="14.5" r="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 8.5H15.5L16.5 12H12" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="7.5" r="2.2" fill="#f7c948" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="6.8" cy="9.5" r="1.8" fill="#ec6b88" />
      <circle cx="13.2" cy="9.5" r="1.8" fill="#ec6b88" />
      <path d="M10 10V16.5M6.5 14H13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function BuildShopItemIcon({
  icon_id,
  size = 54,
}: {
  readonly icon_id: BuildShopIconId;
  readonly size?: number;
}) {
  if (icon_id === "farmland") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M8 38L32 22L56 38L32 54L8 38Z" fill="#8b5e34" stroke="#53351a" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M16 38L32 27.5M22 42L38 31.5M28 46L44 35.5" stroke="#c69663" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M32 14V25M32 21C29 17 25 17 24 19M32 20C35 16 39 16 40 18" stroke="#4e944f" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon_id === "land_deed") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="14" y="10" width="36" height="44" rx="4" fill="#fbf3df" stroke="#7c5229" strokeWidth="2.2" />
        <rect x="20" y="18" width="24" height="14" rx="2" fill="#86c968" stroke="#3f8f45" strokeWidth="1.6" />
        <path d="M20 38H34M20 44H30" stroke="#9c7542" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="42" cy="43" r="6.5" fill="#d95343" stroke="#7a1c10" strokeWidth="1.6" />
        <circle cx="42" cy="43" r="2.5" fill="#fde047" />
      </svg>
    );
  }
  if (icon_id === "sprinkler_1" || icon_id === "sprinkler_2") {
    const is_l2 = icon_id === "sprinkler_2";
    const head_fill = is_l2 ? "#f59e0b" : "#38bdf8";
    const head_stroke = is_l2 ? "#92400e" : "#0369a1";
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="28" y="31" width="8" height="22" rx="2" fill="#64748b" stroke="#334155" strokeWidth="2" />
        <rect x="18" y="27" width="28" height="7" rx="3.5" fill={head_fill} stroke={head_stroke} strokeWidth="2" />
        <path d="M13 22C16 14 23 12 28 18M51 22C48 14 41 12 36 18" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
        {is_l2 && (
          <path d="M32 10V18M24 12L28 19M40 12L36 19" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
        )}
      </svg>
    );
  }
  if (icon_id === "fertilizer") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M18 22H46L50 52H14L18 22Z" fill="#d9b98b" stroke="#6b4b25" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M22 14H42L45 22H19L22 14Z" fill="#b89362" stroke="#6b4b25" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32 44V30M32 37C27 36 25 32 28 30C31 32 32 35 32 37ZM32 35C37 34 39 30 36 28C33 30 32 33 32 35Z" stroke="#3f8f45" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (icon_id === "flower_bed") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="12" y="38" width="40" height="14" rx="2.5" fill="#9c6638" stroke="#53351a" strokeWidth="2" />
        <ellipse cx="22" cy="34" rx="6" ry="5" fill="#4e9a42" />
        <ellipse cx="32" cy="32" rx="7" ry="6" fill="#4e9a42" />
        <ellipse cx="42" cy="34" rx="6" ry="5" fill="#4e9a42" />
        <circle cx="21" cy="27" r="5" fill="#ec6b88" stroke="#9d174d" strokeWidth="1.6" />
        <circle cx="32" cy="24" r="5.5" fill="#f7c948" stroke="#b45309" strokeWidth="1.6" />
        <circle cx="43" cy="27" r="5" fill="#fff8eb" stroke="#a88b63" strokeWidth="1.6" />
      </svg>
    );
  }
  if (icon_id === "garden_lamp") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="23" y="48" width="18" height="7" rx="2" fill="#949188" stroke="#47443d" strokeWidth="2" />
        <rect x="29.5" y="24" width="5" height="24" fill="#3b4248" />
        <rect x="23" y="13" width="18" height="12" rx="2" fill="#ffe484" stroke="#b45309" strokeWidth="2" />
        <path d="M20 14L32 6L44 14H20Z" fill="#3b4248" stroke="#1f2937" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (icon_id === "wood_bench") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="10" y="22" width="44" height="12" rx="2" fill="#9c6638" stroke="#53351a" strokeWidth="2" />
        <rect x="8" y="36" width="48" height="7" rx="2" fill="#b47946" stroke="#53351a" strokeWidth="2" />
        <path d="M15 43V53M49 43V53M15 24V36M49 24V36" stroke="#3b4248" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon_id === "rustic_well") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="16" y="37" width="32" height="17" rx="3" fill="#949188" stroke="#47443d" strokeWidth="2" />
        <path d="M20 22V37M44 22V37M20 30H44" stroke="#7c4f2b" strokeWidth="3" strokeLinecap="round" />
        <path d="M11 24L32 9L53 24H11Z" fill="#b84737" stroke="#5c241b" strokeWidth="2" strokeLinejoin="round" />
        <rect x="28" y="30" width="8" height="6" rx="1" fill="#4ca3d9" stroke="#1e40af" strokeWidth="1.5" />
      </svg>
    );
  }
  if (icon_id === "seed_wheat") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 54V16" stroke="#b58324" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="26" cy="22" rx="5" ry="3" transform="rotate(-30 26 22)" fill="#f2c94c" stroke="#8a6012" strokeWidth="1.6" />
        <ellipse cx="38" cy="22" rx="5" ry="3" transform="rotate(30 38 22)" fill="#f2c94c" stroke="#8a6012" strokeWidth="1.6" />
        <ellipse cx="25" cy="32" rx="5.5" ry="3.2" transform="rotate(-30 25 32)" fill="#eab838" stroke="#8a6012" strokeWidth="1.6" />
        <ellipse cx="39" cy="32" rx="5.5" ry="3.2" transform="rotate(30 39 32)" fill="#eab838" stroke="#8a6012" strokeWidth="1.6" />
        <ellipse cx="26" cy="42" rx="5" ry="3" transform="rotate(-28 26 42)" fill="#f2c94c" stroke="#8a6012" strokeWidth="1.6" />
        <ellipse cx="38" cy="42" rx="5" ry="3" transform="rotate(28 38 42)" fill="#f2c94c" stroke="#8a6012" strokeWidth="1.6" />
      </svg>
    );
  }
  if (icon_id === "seed_corn") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="30" rx="10" ry="18" fill="#f5cc2f" stroke="#94700d" strokeWidth="2" />
        <path d="M26 20H38M24 27H40M24 34H40M26 41H38" stroke="#c89412" strokeWidth="1.6" />
        <path d="M22 48C17 38 19 29 25 35L32 50L39 35C45 29 47 38 42 48L32 55L22 48Z" fill="#4e9f3d" stroke="#2d6621" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (icon_id === "seed_hay") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {/* Feixe estilizado de capim/feno fresco amarrado */}
        <path d="M26 50C20 38 16 24 20 14C24 22 27 32 30 48" fill="#5fb344" stroke="#2d6621" strokeWidth="2" strokeLinejoin="round" />
        <path d="M38 50C44 38 48 24 44 14C40 22 37 32 34 48" fill="#5fb344" stroke="#2d6621" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32 52C28 36 28 20 32 10C36 20 36 36 32 52Z" fill="#7acc52" stroke="#2d6621" strokeWidth="2" strokeLinejoin="round" />
        <path d="M22 26L18 16M42 26L46 16M32 22V11" stroke="#e5c85c" strokeWidth="2.4" strokeLinecap="round" />
        {/* Corda de amarração do feixe */}
        <rect x="21" y="36" width="22" height="5.5" rx="2.6" fill="#d9a145" stroke="#7c4f15" strokeWidth="1.8" />
      </svg>
    );
  }
  if (icon_id === "seed_soy") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M16 44C18 30 30 18 46 18C48 26 40 42 22 48C18 49 15 47 16 44Z" fill="#7bb64c" stroke="#3c6620" strokeWidth="2.2" />
        <circle cx="24" cy="40" r="4.8" fill="#e8cf7a" stroke="#8f7224" strokeWidth="1.6" />
        <circle cx="33" cy="32" r="4.8" fill="#e8cf7a" stroke="#8f7224" strokeWidth="1.6" />
        <circle cx="41" cy="24" r="4.4" fill="#e8cf7a" stroke="#8f7224" strokeWidth="1.6" />
      </svg>
    );
  }
  if (icon_id === "product_egg") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {/* Ninho de palha rústico com 2 ovos frescos */}
        <ellipse cx="32" cy="46" rx="22" ry="9" fill="#d9a145" stroke="#7c4f15" strokeWidth="2.2" />
        <ellipse cx="32" cy="43" rx="17" ry="5.5" fill="#edd079" />
        <ellipse cx="25" cy="31" rx="9" ry="12" transform="rotate(-10 25 31)" fill="#fffaf0" stroke="#9c6a2b" strokeWidth="2.2" />
        <ellipse cx="39" cy="33" rx="9" ry="12" transform="rotate(12 39 33)" fill="#fef3c7" stroke="#9c6a2b" strokeWidth="2.2" />
        <ellipse cx="23" cy="27" rx="2.3" ry="3.8" transform="rotate(-10 23 27)" fill="#ffffff" />
      </svg>
    );
  }
  if (icon_id === "chicken_coop") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {/* Casinha do galinheiro + telhado vermelho + galinha branca na frente */}
        <rect x="10" y="46" width="44" height="7" rx="2.5" fill="#c9a574" stroke="#6b4b25" strokeWidth="2" />
        <rect x="15" y="25" width="30" height="21" rx="2" fill="#b47946" stroke="#53351a" strokeWidth="2" />
        <path d="M11 27L30 13L49 27H11Z" fill="#c94a38" stroke="#6e2318" strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="24" y="33" width="9" height="13" rx="1.5" fill="#4a2e19" />
        {/* Galinha estilizada no pátio */}
        <ellipse cx="44" cy="44" rx="7.5" ry="6" fill="#fffaf0" stroke="#7c5229" strokeWidth="1.8" />
        <circle cx="49" cy="37.5" r="4.2" fill="#fffaf0" stroke="#7c5229" strokeWidth="1.8" />
        <path d="M47 33C48 30.5 51 30.5 51.5 33.5" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M53 38L56.5 39L53 40.5Z" fill="#f59e0b" />
      </svg>
    );
  }
  if (icon_id === "grain_bin") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="12" y="47" width="40" height="7" rx="2" fill="#9b9588" stroke="#4a4339" strokeWidth="2" />
        <rect x="15" y="27" width="34" height="20" rx="2" fill="#a46d3d" stroke="#4a311a" strokeWidth="2" />
        <path d="M19 27C23 20 41 20 45 27H19Z" fill="#eab838" stroke="#8a6012" strokeWidth="1.8" />
        <path d="M15 35H49M15 42H49" stroke="#626b73" strokeWidth="2.2" />
        <path d="M14 25L36 18L38 22L15 28L14 25Z" fill="#c94a38" stroke="#4a311a" strokeWidth="1.6" />
      </svg>
    );
  }
  if (icon_id === "silo_small") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="14" y="48" width="36" height="7" rx="2" fill="#9b9588" stroke="#4a4339" strokeWidth="2" />
        <rect x="20" y="21" width="24" height="27" rx="2" fill="#e7e3d8" stroke="#4a4339" strokeWidth="2" />
        <path d="M20 29H44M20 37H44M20 44H44" stroke="#626b73" strokeWidth="2" />
        <path d="M18 22L32 9L46 22H18Z" fill="#c94a38" stroke="#4a4339" strokeWidth="2" strokeLinejoin="round" />
        <rect x="29" y="6" width="6" height="4" rx="1" fill="#626b73" />
      </svg>
    );
  }
  if (icon_id === "silo_medium") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="8" y="48" width="48" height="7" rx="2" fill="#9b9588" stroke="#4a4339" strokeWidth="2" />
        <rect x="12" y="19" width="24" height="29" rx="2" fill="#e7e3d8" stroke="#4a4339" strokeWidth="2" />
        <path d="M12 27H36M12 35H36M12 43H36" stroke="#626b73" strokeWidth="2" />
        <path d="M10 20L24 8L38 20H10Z" fill="#c94a38" stroke="#4a4339" strokeWidth="2" strokeLinejoin="round" />
        <rect x="36" y="31" width="16" height="17" rx="1.5" fill="#e7e3d8" stroke="#4a4339" strokeWidth="2" />
        <path d="M35 31H53V27H35V31Z" fill="#c94a38" stroke="#4a4339" strokeWidth="1.8" />
      </svg>
    );
  }
  if (icon_id === "silo_industrial") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="6" y="49" width="52" height="6" rx="2" fill="#9b9588" stroke="#4a4339" strokeWidth="2" />
        <rect x="10" y="17" width="15" height="32" fill="#e7e3d8" stroke="#3c444d" strokeWidth="1.8" />
        <rect x="26" y="17" width="15" height="32" fill="#e7e3d8" stroke="#3c444d" strokeWidth="1.8" />
        <path d="M10 26H41M10 35H41M10 43H41" stroke="#626b73" strokeWidth="1.8" />
        <path d="M9 18L17.5 9L26 18H9Z" fill="#3b6e8c" stroke="#254457" strokeWidth="1.8" />
        <path d="M25 18L33.5 9L42 18H25Z" fill="#3b6e8c" stroke="#254457" strokeWidth="1.8" />
        <rect x="16" y="11" width="19" height="3" fill="#626b73" />
        <rect x="41" y="29" width="14" height="20" rx="1.5" fill="#e7e3d8" stroke="#3c444d" strokeWidth="1.8" />
        <rect x="40" y="25" width="16" height="4" fill="#3b6e8c" stroke="#254457" strokeWidth="1.6" />
      </svg>
    );
  }
  if (icon_id === "farm_house") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="10" y="49" width="44" height="6" rx="2" fill="#7f7c74" stroke="#47443d" strokeWidth="2" />
        <rect x="14" y="27" width="36" height="22" rx="1.5" fill="#f4ebd6" stroke="#53351a" strokeWidth="2" />
        <rect x="41" y="12" width="6" height="12" fill="#7f7c74" stroke="#47443d" strokeWidth="1.6" />
        <path d="M8 29L32 11L56 29H8Z" fill="#c94a38" stroke="#5c241b" strokeWidth="2" strokeLinejoin="round" />
        <rect x="27" y="34" width="10" height="15" rx="1" fill="#7c4f2b" stroke="#4a311a" strokeWidth="1.6" />
        <rect x="17" y="33" width="7" height="7" rx="1" fill="#ffe79b" stroke="#7c4f2b" strokeWidth="1.5" />
        <rect x="40" y="33" width="7" height="7" rx="1" fill="#ffe79b" stroke="#7c4f2b" strokeWidth="1.5" />
      </svg>
    );
  }
  if (icon_id === "garage") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="8" y="48" width="48" height="6" rx="2" fill="#9b9588" stroke="#4a4339" strokeWidth="2" />
        <rect x="11" y="23" width="42" height="25" rx="2" fill="#f4ebd6" stroke="#3c444d" strokeWidth="2" />
        <rect x="8" y="17" width="48" height="7" rx="2" fill="#456b86" stroke="#254457" strokeWidth="2" />
        <rect x="16" y="30" width="14" height="18" rx="1" fill="#64748b" stroke="#334155" strokeWidth="1.6" />
        <rect x="34" y="30" width="14" height="18" rx="1" fill="#64748b" stroke="#334155" strokeWidth="1.6" />
        <path d="M23 33V45M41 33V45" stroke="#f4c430" strokeWidth="1.6" strokeDasharray="3 3" />
      </svg>
    );
  }
  if (icon_id === "golf_cart") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M18 18H44L47 22H16L18 18Z" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
        <path d="M21 22V35M42 22V35" stroke="#475569" strokeWidth="2" />
        <rect x="15" y="33" width="34" height="11" rx="3" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
        <circle cx="22" cy="46" r="5.5" fill="#374151" stroke="#1f2937" strokeWidth="2" />
        <circle cx="43" cy="46" r="5.5" fill="#374151" stroke="#1f2937" strokeWidth="2" />
      </svg>
    );
  }
  if (icon_id === "tractor") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="15" y="25" width="24" height="15" rx="3" fill="#4e944f" stroke="#264b27" strokeWidth="2" />
        <rect x="21" y="15" width="14" height="11" rx="2" fill="#bfe3f7" stroke="#264b27" strokeWidth="2" />
        <rect x="39" y="28" width="12" height="11" rx="2" fill="#3b7d3c" stroke="#264b27" strokeWidth="2" />
        <circle cx="23" cy="43" r="9.5" fill="#374151" stroke="#1f2937" strokeWidth="2" />
        <circle cx="23" cy="43" r="3.5" fill="#facc15" />
        <circle cx="46" cy="45" r="6" fill="#374151" stroke="#1f2937" strokeWidth="2" />
        <circle cx="46" cy="45" r="2.2" fill="#facc15" />
      </svg>
    );
  }
  if (icon_id === "harvester") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="16" y="20" width="28" height="19" rx="3" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        <rect x="34" y="14" width="11" height="9" rx="2" fill="#bfe3f7" stroke="#78350f" strokeWidth="1.8" />
        <rect x="44" y="34" width="13" height="9" rx="2" fill="#c94a38" stroke="#78350f" strokeWidth="1.8" />
        <circle cx="24" cy="43" r="6.5" fill="#374151" stroke="#1f2937" strokeWidth="2" />
        <circle cx="40" cy="42" r="8" fill="#374151" stroke="#1f2937" strokeWidth="2" />
      </svg>
    );
  }
  if (icon_id === "clear") {
    return <DemolishCornerIcon size={size} />;
  }
  // Implementos (arado, semeadeira, pulverizador, carreta)
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="10" y="25" width="44" height="8" rx="3" fill={icon_id === "sprayer_impl" ? "#3b82f6" : icon_id === "trailer_impl" ? "#d97706" : "#c94a38"} stroke="#3f2d21" strokeWidth="2" />
      <path d="M18 33V46M32 33V46M46 33V46M32 16V25" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
      <circle cx="18" cy="47" r="4" fill="#374151" />
      <circle cx="46" cy="47" r="4" fill="#374151" />
    </svg>
  );
}
