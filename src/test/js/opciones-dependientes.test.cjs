const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const codigo = fs.readFileSync('src/main/resources/static/js/nueva-orden.js', 'utf8');
const funcion = codigo.slice(codigo.indexOf('function actualizarOpcionesDependientes('), codigo.indexOf('function correspondeDisenioBirome('));
const contexto = vm.createContext({});
vm.runInContext(funcion, contexto);

function formulario(tipo, medida) {
    const esquema = JSON.parse(fs.readFileSync('doc/jsonProductos/plotterImpresion.json'));
    const opciones = [...esquema[1].opciones.map(value => [value, undefined]),
        ...esquema[1].opcionesPorValor.DTF.map(value => [value, 'DTF'])].map(([value, optionFor]) => {
        const input = { value, name: 'items[0].detalles[medida]', checked: value === medida, disabled: false };
        return { dataset: { optionFor }, style: {}, input, querySelector: () => input };
    });
    const personalizado = { value: '28x75 cm', disabled: false };
    const bloque = { dataset: { showIf: 'OTRA' }, style: {}, querySelectorAll: () => [personalizado] };
    const grupo = {
        dataset: { optionsDependOn: 'tipo_papel' },
        querySelectorAll: () => opciones,
        querySelector: selector => selector === 'input' ? opciones[0].input : opciones.find(o => o.input.checked)?.input
    };
    const item = {
        tipo,
        querySelector: () => ({ value: item.tipo }),
        querySelectorAll: selector => selector === '[data-options-depend-on]' ? [grupo] : [bloque]
    };
    return { item, opciones, personalizado, bloque, grupo, actualizar: () => contexto.actualizarOpcionesDependientes(item) };
}

test('DTF muestra sus medidas y conserva una orden existente', () => {
    const f = formulario('DTF', '28X40 CM');
    f.actualizar();
    assert.deepEqual(f.opciones.filter(o => !o.input.disabled).map(o => o.input.value), ['28X30 CM', '28X40 CM', '28X60 CM', '28X100 CM', 'OTRA']);
    assert.equal(f.grupo.querySelector('input:checked').value, '28X40 CM');
});
test('cambiar a papel descarta la medida incompatible', () => {
    const f = formulario('DTF', '28X60 CM');
    f.actualizar(); f.item.tipo = 'BLUEBACK'; f.actualizar();
    assert.equal(f.grupo.querySelector('input:checked'), undefined);
    assert.deepEqual(f.opciones.filter(o => !o.input.disabled).map(o => o.input.value), ['A2', 'A1', 'A0', 'OTRA']);
});
test('OTRA conserva la medida personalizada y una medida estándar la limpia', () => {
    const f = formulario('DTF', 'OTRA'); f.actualizar();
    assert.equal(f.personalizado.disabled, false);
    assert.equal(f.personalizado.value, '28x75 cm');
    f.opciones.forEach(o => o.input.checked = o.input.value === '28X30 CM'); f.actualizar();
    assert.equal(f.personalizado.disabled, true);
    assert.equal(f.personalizado.value, '');
});
test('las opciones de cada ítem son independientes', () => {
    const a = formulario('DTF', '28X30 CM'), b = formulario('OBRA 80 GRS', 'A2');
    a.actualizar(); b.actualizar();
    assert.equal(a.grupo.querySelector('input:checked').value, '28X30 CM');
    assert.equal(b.grupo.querySelector('input:checked').value, 'A2');
});
