import { item, mm, section } from './shared.js';

export const toolSteel = section('tool-steel', 'Вся инструментальная сталь', 'Вид проката', 'diameter thickness width grade', [
  ['round', 'diameter grade standard'],
  ['strip', 'thickness width grade standard'],
]);

const round = (id, diameter, grade) => item(toolSteel, id, 1, `Круг инструментальный Ø${mm(diameter)}`, 'т',
  { diameter, shape: 'Круглое', grade, standard: 'ГОСТ 2590-2006' }, [diameter]);
const strip = (id, thickness, width, grade) => item(toolSteel, id, 2, `Полоса инструментальная ${mm(thickness, width)}`, 'кг',
  { thickness, width, grade }, [thickness, width]);

// TASK-06, 02.8. The round bar standard is not applicable to strips.
export const toolProducts = [
  round('T01', 14, 'У8А'),
  round('T02', 25, '9ХС'),
  round('T03', 30, 'ХВГ'),
  strip('T04', 12, 40, 'Х12Ф1'),
  strip('T05', 30, 300, 'Х12МФ'),
  round('T06', 20, 'У8А'),
  round('T07', 25, 'У8А'),
  round('T08', 20, '9ХС'),
  round('T09', 25, 'ХВГ'),
  round('T10', 40, 'Х12МФ'),
  strip('T11', 20, 100, 'Х12Ф1'),
  strip('T12', 30, 610, 'Х12Ф1'),
  strip('T13', 12, 610, 'Х12МФ'),
  strip('T14', 30, 610, 'Х12МФ'),
  strip('T15', 40, 300, 'Х12МФ'),
];
