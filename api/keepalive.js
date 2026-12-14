const { sb } = require("./_lib");

// Roda sozinha 1 vez por dia (veja o vercel.json). Faz uma consulta mínima no banco
// para o Supabase não pausar o projeto por falta de uso. Não devolve nenhuma receita.
module.exports = async (req, res) => {
  try {
    await sb("recipes?select=id&limit=1");
    res.status(200).json({ ok: true, em: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, erro: e.message });
  }
};
