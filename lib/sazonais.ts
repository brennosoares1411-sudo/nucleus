// Frutas e legumes da época no Brasil (referência geral, CEAGESP/Embrapa; varia por região). Mês 1 a 12.
export const SAZONAIS: Record<number, { frutas: string[]; legumes: string[] }> = {
  1: { frutas: ['Abacaxi', 'Banana', 'Manga', 'Melancia', 'Melão', 'Pêssego', 'Uva', 'Goiaba'], legumes: ['Abobrinha', 'Berinjela', 'Pepino', 'Quiabo', 'Tomate', 'Milho verde', 'Jiló'] },
  2: { frutas: ['Abacaxi', 'Banana', 'Manga', 'Melancia', 'Melão', 'Uva', 'Maracujá', 'Goiaba'], legumes: ['Abobrinha', 'Berinjela', 'Pepino', 'Quiabo', 'Tomate', 'Milho verde', 'Vagem'] },
  3: { frutas: ['Banana', 'Manga', 'Maracujá', 'Uva', 'Goiaba', 'Mamão', 'Limão'], legumes: ['Abóbora', 'Abobrinha', 'Berinjela', 'Chuchu', 'Quiabo', 'Vagem', 'Tomate'] },
  4: { frutas: ['Banana', 'Caqui', 'Goiaba', 'Mamão', 'Maracujá', 'Tangerina', 'Limão'], legumes: ['Abóbora', 'Batata-doce', 'Chuchu', 'Beterraba', 'Cenoura', 'Couve-flor', 'Vagem'] },
  5: { frutas: ['Banana', 'Caqui', 'Laranja', 'Mamão', 'Tangerina', 'Limão', 'Kiwi'], legumes: ['Abóbora', 'Batata-doce', 'Beterraba', 'Brócolis', 'Cenoura', 'Couve', 'Mandioca'] },
  6: { frutas: ['Laranja', 'Tangerina', 'Limão', 'Kiwi', 'Maçã', 'Mamão', 'Caqui'], legumes: ['Brócolis', 'Couve', 'Couve-flor', 'Cenoura', 'Mandioca', 'Repolho', 'Beterraba'] },
  7: { frutas: ['Laranja', 'Tangerina', 'Maçã', 'Limão', 'Kiwi', 'Morango', 'Abacate'], legumes: ['Brócolis', 'Couve-flor', 'Repolho', 'Cenoura', 'Espinafre', 'Mandioca', 'Inhame'] },
  8: { frutas: ['Laranja', 'Morango', 'Maçã', 'Abacate', 'Kiwi', 'Mamão', 'Tangerina'], legumes: ['Brócolis', 'Espinafre', 'Alface', 'Repolho', 'Cenoura', 'Rabanete', 'Chuchu'] },
  9: { frutas: ['Morango', 'Abacate', 'Laranja', 'Mamão', 'Maçã', 'Limão', 'Banana'], legumes: ['Alface', 'Rúcula', 'Rabanete', 'Beterraba', 'Cenoura', 'Ervilha', 'Chuchu'] },
  10: { frutas: ['Abacaxi', 'Abacate', 'Banana', 'Manga', 'Morango', 'Pêssego', 'Maracujá'], legumes: ['Alface', 'Abobrinha', 'Ervilha', 'Pepino', 'Tomate', 'Vagem', 'Beterraba'] },
  11: { frutas: ['Abacaxi', 'Manga', 'Melancia', 'Melão', 'Pêssego', 'Uva', 'Ameixa', 'Goiaba'], legumes: ['Abobrinha', 'Berinjela', 'Pepino', 'Tomate', 'Vagem', 'Quiabo', 'Milho verde'] },
  12: { frutas: ['Abacaxi', 'Manga', 'Melancia', 'Melão', 'Pêssego', 'Uva', 'Ameixa', 'Goiaba'], legumes: ['Abobrinha', 'Berinjela', 'Pepino', 'Quiabo', 'Tomate', 'Milho verde', 'Jiló'] },
}
export const NOMES_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
