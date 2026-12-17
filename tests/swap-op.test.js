import { describe, expect, it } from 'bun:test'
import { applyOperator, parse, swapOp, write } from '../src/core/ids.js'

const tree = text => parse(text, { open: true }).tree

describe('swapOp flattening to ternary operators', () => {
  it('flattens a nested same-axis binary chain when swapping to a ternary operator', () => {
    expect(write(swapOp(tree('⿱⿱𘠀𘠁𘠂'), [], '⿳').tree)).toBe('⿳𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿱𘠀⿱𘠁𘠂'), [], '⿳').tree)).toBe('⿳𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿰⿰𘠀𘠁𘠂'), [], '⿲').tree)).toBe('⿲𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿰𘠀⿰𘠁𘠂'), [], '⿲').tree)).toBe('⿲𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿱⿱𘠀𘠁𘠂'), [], '⿲').tree)).toBe('⿲𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿰𘠃⿱⿱𘠀𘠁𘠂'), [1], '⿳').tree)).toBe('⿰𘠃⿳𘠀𘠁𘠂')
    expect(write(swapOp(tree('⿱⿱𘠀𘠁⬚'), [], '⿳').tree)).toBe('⿳𘠀𘠁⬚')
    expect(write(swapOp(tree('⿱⿱𘠀𘠁⿱𘠂𘠃'), [], '⿳').tree)).toBe('⿳⿱𘠀𘠁⿱𘠂𘠃⬚')
    expect(write(swapOp(tree('⿰𘠀⿱𘠁𘠂'), [], '⿲').tree)).toBe('⿲𘠀⿱𘠁𘠂⬚')
    expect(applyOperator(tree('⿱⿱𘠀𘠁𘠂'), [], '⿳')).toEqual({
      tree: tree('⿳𘠀𘠁𘠂'),
      chosen: [],
    })
  })
})
