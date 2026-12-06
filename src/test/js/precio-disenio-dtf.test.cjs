const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const codigo = fs.readFileSync('src/main/resources/static/js/nueva-orden.js', 'utf8');
function preparar(id = 36) {
    const estado = { tipo: 'DTF', medida: '28X30 CM' };
    const precio = { value: 2000, getAttribute: () => null };
    const disenio = { value: 700, dataset: {} };
    const check = { checked: true };
    const elementos = { currentProductoId: { value: id }, precioDisenioBase: { value: 700 }, inputTotal: {}, inputPrecioDisenio: {} };
    const item = { querySelector: selector => ({
        '.input-precio-item': precio, '.input-disenio-item': disenio, '.check-disenio-item': check,
        '[name*="detalles[tipo_papel]"]:checked': { value: estado.tipo },
        '[name*="detalles[medida]"]:checked': { value: estado.medida }
    }[selector]) };
    const document = { getElementById: id => elementos[id], querySelector: () => null, querySelectorAll: () => [item] };
    const contexto = vm.createContext({ document, actualizarEstiloModificacionMedioPago: () => {} });
    vm.runInContext(codigo.slice(codigo.indexOf('const ID_PRODUCTO_BIROMES'), codigo.indexOf('// --- 1.')), contexto);
    vm.runInContext(codigo.slice(codigo.indexOf('function correspondeDisenioBirome'), codigo.indexOf('function mostrarModalValidacion')), contexto);
    vm.runInContext(codigo.slice(codigo.indexOf('function recalcular()'), codigo.indexOf('function actualizarEstiloModificacionMedioPago')), contexto);
    return { estado, disenio, check, elementos, recalcular: () => contexto.recalcular() };
}
test('las cuatro medidas sobrescriben el precio de base y actualizan el total', () => {
    const f = preparar();
    for (const [medida, precio] of [['28X30 CM',3800], ['28X40 CM',5000], ['28X60 CM',9500], ['28X100 CM',15000]]) {
        f.estado.medida = medida; f.recalcular();
        assert.equal(f.disenio.value, precio);
        assert.equal(f.elementos.inputTotal.value, precio + 2000);
    }
});
test('OTRA y papel recuperan el precio de base editable', () => {
    const f = preparar(); f.recalcular();
    f.estado.medida = 'OTRA'; f.recalcular();
    assert.equal(f.disenio.value, 700); assert.equal(f.disenio.readOnly, false);
    f.estado.medida = '28X100 CM'; f.recalcular();
    f.estado.tipo = 'BLUEBACK'; f.recalcular();
    assert.equal(f.disenio.value, 700);
});
test('no cobra diseño cuando se desmarca el adicional', () => {
    const f = preparar(); f.recalcular(); f.check.checked = false; f.recalcular();
    assert.equal(f.disenio.value, 0); assert.equal(f.elementos.inputTotal.value, 2000);
});
test('DTF no sobrescribe el diseño de otros productos', () => {
    const f = preparar(20); f.recalcular(); assert.equal(f.disenio.value, 700);
});
