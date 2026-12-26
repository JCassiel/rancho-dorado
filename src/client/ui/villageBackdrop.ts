/**
 * Cozy animated pixel-art village backdrop (sunset sky, drifting clouds, rolling hills,
 * spinning windmill, silo, farmhouse cottages, wooden pasture fence, and swaying crops).
 * Lightweight inline SVG + GPU-composited CSS animations; respects prefers-reduced-motion.
 */
export function renderVillageBackdropHtml(): string {
  return `
    <div class="village-backdrop" aria-hidden="true">
      <div class="vb-sky"></div>
      <div class="vb-sun-wrap">
        <svg class="vb-sun" viewBox="0 0 32 32" shape-rendering="crispEdges">
          <rect x="10" y="2" width="12" height="28" fill="rgba(255,226,140,0.28)"/>
          <rect x="2" y="10" width="28" height="12" fill="rgba(255,226,140,0.28)"/>
          <rect x="6" y="6" width="20" height="20" fill="rgba(255,214,116,0.42)"/>
          <rect x="9" y="9" width="14" height="14" fill="#FAD06C"/>
          <rect x="11" y="11" width="10" height="10" fill="#FFF2B8"/>
        </svg>
      </div>

      <div class="vb-clouds vb-clouds-far">
        <svg viewBox="0 0 240 48" preserveAspectRatio="none" shape-rendering="crispEdges">
          <g fill="#FFF5DE" opacity="0.72">
            <rect x="18" y="16" width="26" height="8"/>
            <rect x="24" y="12" width="14" height="4"/>
            <rect x="108" y="10" width="32" height="8"/>
            <rect x="114" y="6" width="18" height="4"/>
            <rect x="188" y="20" width="28" height="7"/>
            <rect x="194" y="16" width="14" height="4"/>
          </g>
          <g fill="#F6C99E" opacity="0.55">
            <rect x="18" y="22" width="26" height="2"/>
            <rect x="108" y="16" width="32" height="2"/>
            <rect x="188" y="25" width="28" height="2"/>
          </g>
        </svg>
      </div>

      <div class="vb-clouds vb-clouds-near">
        <svg viewBox="0 0 240 48" preserveAspectRatio="none" shape-rendering="crispEdges">
          <g fill="#FFF8E8" opacity="0.86">
            <rect x="46" y="22" width="36" height="9"/>
            <rect x="54" y="17" width="20" height="5"/>
            <rect x="150" y="14" width="40" height="10"/>
            <rect x="160" y="9" width="20" height="5"/>
          </g>
        </svg>
      </div>

      <!-- Rolling sunset hills, silo, cottage, windmill, barn, fence & crops -->
      <svg class="vb-landscape" viewBox="0 0 360 180" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">
        <!-- Far warm lavender-sage hills -->
        <path d="M0 112 L28 96 L64 96 L96 108 L138 92 L182 92 L222 106 L268 88 L314 92 L360 104 L360 180 L0 180 Z" fill="#9BB38C"/>
        <!-- Mid rolling hills -->
        <path d="M0 124 L42 114 L92 116 L142 126 L196 112 L252 110 L308 122 L360 114 L360 180 L0 180 Z" fill="#789D68"/>

        <!-- Grain Silo (left village cluster) -->
        <g transform="translate(26, 80)">
          <rect x="4" y="4" width="12" height="4" fill="#B84B32"/>
          <rect x="2" y="8" width="16" height="26" fill="#E8DAC0"/>
          <rect x="2" y="14" width="16" height="2" fill="#BFA988"/>
          <rect x="2" y="22" width="16" height="2" fill="#BFA988"/>
          <rect x="14" y="8" width="4" height="26" fill="#CBB696"/>
        </g>

        <!-- Cozy Red Barn -->
        <g transform="translate(44, 86)">
          <rect x="8" y="0" width="18" height="4" fill="#8C2F1E"/>
          <rect x="4" y="4" width="26" height="5" fill="#B8442C"/>
          <rect x="0" y="9" width="34" height="4" fill="#CC593D"/>
          <rect x="3" y="13" width="28" height="16" fill="#B8442C"/>
          <rect x="12" y="17" width="10" height="12" fill="#5C351B"/>
          <rect x="13" y="18" width="8" height="11" fill="#7D4A27"/>
          <rect x="14" y="10" width="6" height="4" fill="#FAF0D7"/>
        </g>

        <!-- Farmhouse Cottage with warm glowing window & chimney smoke (center-right) -->
        <g transform="translate(216, 86)">
          <!-- Chimney -->
          <rect x="22" y="2" width="5" height="9" fill="#8C5A34"/>
          <rect class="vb-smoke vb-smoke-1" x="23" y="-4" width="4" height="4" fill="#FFF8E7" opacity="0.65"/>
          <rect class="vb-smoke vb-smoke-2" x="25" y="-10" width="5" height="4" fill="#FFF8E7" opacity="0.45"/>
          <!-- Roof -->
          <rect x="6" y="6" width="20" height="4" fill="#9E3824"/>
          <rect x="2" y="10" width="28" height="5" fill="#CC593D"/>
          <!-- Walls -->
          <rect x="4" y="15" width="24" height="14" fill="#F5E6C4"/>
          <rect x="4" y="15" width="2" height="14" fill="#7A4E2D"/>
          <rect x="26" y="15" width="2" height="14" fill="#7A4E2D"/>
          <!-- Door & glowing window -->
          <rect x="8" y="20" width="6" height="9" fill="#6B3E22"/>
          <rect x="17" y="19" width="6" height="5" fill="#F6C851"/>
          <rect x="19" y="19" width="2" height="5" fill="#6B3E22"/>
        </g>

        <!-- Windmill (right hill) with animated blades -->
        <g transform="translate(292, 68)">
          <rect x="8" y="14" width="12" height="34" fill="#E6D2B0"/>
          <rect x="6" y="28" width="16" height="20" fill="#D4BA92"/>
          <rect x="11" y="38" width="6" height="10" fill="#5C351B"/>
          <rect x="7" y="10" width="14" height="5" fill="#9E3824"/>
          <g class="vb-windmill-blades" transform="translate(14, 16)">
            <rect x="-2" y="-18" width="4" height="36" fill="#6B3E22"/>
            <rect x="-18" y="-2" width="36" height="4" fill="#6B3E22"/>
            <rect x="1" y="-16" width="5" height="11" fill="#FAF0D7"/>
            <rect x="-6" y="5" width="5" height="11" fill="#FAF0D7"/>
            <rect x="5" y="1" width="11" height="5" fill="#FAF0D7"/>
            <rect x="-16" y="-6" width="11" height="5" fill="#FAF0D7"/>
            <rect x="-2" y="-2" width="4" height="4" fill="#E8A328"/>
          </g>
        </g>

        <!-- Pine trees -->
        <g fill="#3E6E46">
          <rect x="12" y="102" width="4" height="12"/>
          <rect x="8" y="106" width="12" height="8"/>
          <rect x="98" y="100" width="4" height="14"/>
          <rect x="94" y="105" width="12" height="9"/>
          <rect x="184" y="98" width="4" height="14"/>
          <rect x="180" y="103" width="12" height="9"/>
          <rect x="338" y="102" width="4" height="12"/>
          <rect x="334" y="106" width="12" height="8"/>
        </g>

        <!-- Foreground meadow & golden crop fields -->
        <path d="M0 134 L70 128 L160 134 L250 128 L360 136 L360 180 L0 180 Z" fill="#588A52"/>
        <!-- Cultivated golden wheat strips -->
        <rect x="0" y="146" width="360" height="34" fill="#467543"/>
        <g class="vb-crops">
          <rect x="10" y="142" width="6" height="10" fill="#E8A328"/>
          <rect x="20" y="144" width="6" height="8" fill="#F6C851"/>
          <rect x="30" y="141" width="6" height="11" fill="#E8A328"/>
          <rect x="40" y="143" width="6" height="9" fill="#F6C851"/>
          <rect x="50" y="142" width="6" height="10" fill="#E8A328"/>
          <rect x="118" y="143" width="6" height="9" fill="#F6C851"/>
          <rect x="128" y="141" width="6" height="11" fill="#E8A328"/>
          <rect x="138" y="143" width="6" height="9" fill="#F6C851"/>
          <rect x="242" y="142" width="6" height="10" fill="#E8A328"/>
          <rect x="252" y="140" width="6" height="12" fill="#F6C851"/>
          <rect x="262" y="142" width="6" height="10" fill="#E8A328"/>
          <rect x="272" y="144" width="6" height="8" fill="#F6C851"/>
          <rect x="318" y="142" width="6" height="10" fill="#E8A328"/>
          <rect x="328" y="140" width="6" height="12" fill="#F6C851"/>
        </g>

        <!-- Wooden pasture fence -->
        <g fill="#7A4A28">
          <rect x="0" y="136" width="360" height="3"/>
          <rect x="0" y="142" width="360" height="3"/>
        </g>
        <g fill="#5C351B">
          <rect x="14" y="132" width="4" height="16"/>
          <rect x="48" y="132" width="4" height="16"/>
          <rect x="82" y="132" width="4" height="16"/>
          <rect x="116" y="132" width="4" height="16"/>
          <rect x="150" y="132" width="4" height="16"/>
          <rect x="184" y="132" width="4" height="16"/>
          <rect x="218" y="132" width="4" height="16"/>
          <rect x="252" y="132" width="4" height="16"/>
          <rect x="286" y="132" width="4" height="16"/>
          <rect x="320" y="132" width="4" height="16"/>
          <rect x="352" y="132" width="4" height="16"/>
        </g>

        <!-- Pixel wildflowers along foreground -->
        <rect x="70" y="156" width="4" height="4" fill="#F6C851"/>
        <rect x="172" y="160" width="4" height="4" fill="#FFF8E7"/>
        <rect x="212" y="154" width="4" height="4" fill="#E88AA4"/>
        <rect x="296" y="158" width="4" height="4" fill="#F6C851"/>
      </svg>
    </div>
  `;
}
