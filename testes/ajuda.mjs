/** Prepara o navegador e chega aos comandos que ficam em menus. Uso: const ir = await ajuda(p). */
export async function ajuda(p, dupla = false) {
  await p.addInitScript((d) => {
    if (!localStorage.getItem('construtor-mapas:vista'))
      localStorage.setItem('construtor-mapas:vista', JSON.stringify({ dupla: d, divisao: 50 }));
  }, dupla);
  const bt = (n) => p.getByRole('button', { name: n, exact: true }),
    noMenu = [
      'Novo',
      'Exemplo',
      'Estilizado',
      'Realista',
      'Converter para estilizado',
      'Converter para realista',
    ],
    est = () =>
      p.evaluate(() => {
        const s = window.usar.getState();
        return { isolar: s.isolar, dupla: s.dupla };
      });
  const menu = async (abre) => {
    const m = bt('Menu do projeto');
    if (((await m.getAttribute('aria-expanded')) === 'true') !== abre) await m.click();
  };
  const ir = async (n) => {
    if (noMenu.includes(n)) {
      await menu(true);
      await bt(n).click();
      return menu(false);
    }
    if (n === 'Prédio inteiro') return bt('Por fora').click();
    if (n === 'Só este andar') return bt('Planta').click();
    if (n === 'De cima')
      return (await est()).isolar ? bt('Planta').click() : p.getByLabel('Ver de cima').check();
    if (n === 'Inclinada' && !(await est()).isolar) return p.getByLabel('Ver de cima').uncheck();
    if (n === 'Copiar para cima' || n === 'Andar vazio acima') {
      await bt('Novo andar').click();
      await bt(n).click();
      return ir.fecha();
    }
    return bt(n).click();
  };
  ir.menu = menu;
  ir.fecha = async () => {
    if (await bt('Fechar ajustes').count()) await bt('Fechar ajustes').click();
  };
  ir.altura = async (v) => {
    await bt('Editar andar').click();
    const a = p.getByLabel('Altura', { exact: true }).first();
    await a.fill(String(v));
    await a.press('Enter');
    await ir.fecha();
  };
  /** Abre um tipo da barra, como ir.tipo("Natureza", "Água", "Rio"). */
  ir.tipo = async (cat, tipo, opcao) => {
    const c = p
        .getByRole('navigation', { name: 'Ferramentas' })
        .getByRole('button', { name: cat, exact: true }),
      b = p.locator('.bandeja');
    if (await bt('Abrir bandeja').count()) await bt('Abrir bandeja').click();
    if ((await c.getAttribute('aria-pressed')) !== 'true') await c.click();
    if (await b.locator('.tipos').count())
      await b.locator('.tipos').getByRole('button', { name: tipo, exact: true }).click();
    if (opcao)
      await b.locator(':is(.fila, .opcoes)').getByRole('button', { name: opcao }).first().click();
  };
  /** Tira a bandeja da frente do mapa. */
  ir.recolhe = async () => {
    if (await bt('Recolher bandeja').count()) await bt('Recolher bandeja').click();
  };
  ir.hora = (n) => ir.tipo('Ambiente', 'Hora do dia', n);
  return ir;
}
