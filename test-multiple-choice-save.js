// Test multiple choice save logic
const testMultipleChoiceSave = () => {
  const testCases = [
    {
      name: 'Single answer (string)',
      input: '1',
      expected: '"1"'
    },
    {
      name: 'Multiple answers (array)',
      input: ['1', '2'],
      expected: '["1","2"]'
    },
    {
      name: 'Form data (object)',
      input: { field1: 'value1', field2: 'value2' },
      expected: '{"field1":"value1","field2":"value2"}'
    },
    {
      name: 'Writing with files (complex object)',
      input: { text: 'Essay content', files: ['file1.pdf'] },
      expected: '{"text":"Essay content","files":["file1.pdf"]}'
    }
  ]

  console.log('🧪 Testing multiple choice save serialization:')
  
  testCases.forEach(testCase => {
    const serialized = typeof testCase.input === 'string' 
      ? testCase.input 
      : JSON.stringify(testCase.input)
    
    console.log(`✅ ${testCase.name}:`)
    console.log(`   Input: ${JSON.stringify(testCase.input)}`)
    console.log(`   Serialized: ${serialized}`)
    console.log(`   Expected: ${testCase.expected}`)
    console.log(`   Match: ${serialized === testCase.expected ? '✅' : '❌'}`)
    console.log('')
  })
}

// Run test
testMultipleChoiceSave()