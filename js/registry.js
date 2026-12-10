// 模块注册表：新增一个子功能 = 加一个文件夹 + 在这里加一行
// 约定：每个模块入口导出 default，字段见 docs/DESIGN.md「模块契约」

export const modules = [
  () => import(new URL('../modules/omikuji/module.js', import.meta.url).href),
  () => import(new URL('../modules/answers/module.js', import.meta.url).href),
  () => import(new URL('../modules/bomb/module.js', import.meta.url).href),
];

let cache = null;

/** 加载全部已启用模块；任何模块失败都只跳过自己，不影响站点 */
export async function loadModules() {
  if (cache) return cache;
  const loaded = await Promise.all(
    modules.map(async load => {
      try {
        const mod = (await load()).default;
        return mod && mod.enabled !== false ? mod : null;
      } catch (e) {
        console.error('[module] 加载失败', e);
        return null;
      }
    })
  );
  cache = loaded.filter(Boolean);
  return cache;
}
