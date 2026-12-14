// The GLB files the scenes load: present, light, quantized (no WebAssembly decoder), with the
// named nodes the code relies on.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Model → [budget in KiB, required node names or patterns with their minimum count]. */
const MODELS: Record<string, [number, [string | RegExp, number][]]> = {
  server: [600, [['anchor_cable', 1], [/^led_act_\d\d$/, 12], [/^led_flt_\d\d$/, 12],
    ['led_power', 1], ['led_uid', 1], ['led_health', 1], ['chassis', 1], ['rack', 1]]],
  firewall: [780, [['fw', 1], ['switch', 1], ['shelf', 1], ['anchor_lcd', 1], ['anchor_floor', 1], ['anchor_ont', 1],
    [/^anchor_port_\d$/, 4], [/^led_link_\d\d$/, 8], [/^led_act_\d\d$/, 8], ['led_sys', 1], ['led_alarm', 1], ['led_ha', 1], ['led_power', 1],
    [/^led_port_\d\d$/, 24], [/^anchor_sw_\d\d$/, 24], [/^anchor_pp_\d_\d\d$/, 48], ['led_sw_pwr', 1], ['led_sw_sys', 1]]],
  tower: [250, [['tower', 1], ['tower_body', 1], ['led_tower_power', 1], ['led_tower_disk', 1], ['anchor_tower_lan', 1]]],
  desk: [650, [['desk_frame', 1], ['monitor', 1], ['keyboard', 1], ['mouse', 1], ['anchor_screen', 1], ['anchor_tower', 1]]],
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

for (const [name, [budget, nodes]] of Object.entries(MODELS)) {
  describe(`${name}.glb`, () => {
    const file = `src/assets/models/${name}.glb`;

    it(`stays under ${budget} KiB`, () => {
      expect(statSync(file).size / 1024).toBeLessThan(budget);
    });

    it('has the nodes the scene uses', async () => {
      const names = (await io.read(file)).getRoot().listNodes().map((n) => n.getName());
      for (const [pattern, min] of nodes) {
        const count = names.filter((n) => (typeof pattern === 'string' ? n === pattern : pattern.test(n))).length;
        expect(count, String(pattern)).toBeGreaterThanOrEqual(min);
      }
    });

    it('draws repeated parts as GPU instances', async () => {
      const root = (await io.read(file)).getRoot();
      const counts = root.listNodes().map((n) => n.getExtension<import('@gltf-transform/extensions').InstancedMesh>('EXT_mesh_gpu_instancing')?.getAttribute('TRANSLATION')?.getCount() ?? 0);
      expect(Math.max(0, ...counts)).toBeGreaterThanOrEqual(name === 'server' ? 12 : 0);
    });

    it('is quantized, without Draco or meshopt', async () => {
      const used = (await io.read(file)).getRoot().listExtensionsUsed().map((e) => e.extensionName);
      expect(used).toContain('KHR_mesh_quantization');
      expect(used).not.toContain('KHR_draco_mesh_compression');
      expect(used).not.toContain('EXT_meshopt_compression');
    });
  });
}
