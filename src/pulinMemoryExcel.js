function blankTemplateVars(text) {
  return String(text || '')
    .replace(/【[^】]*】/g, '【 】')
    .replace(/\bX+(\.X+)?\b/g, '【 】')
    .replace(/\d+(\.\d+)?%/g, '【 】%')
    .replace(/\b\d+\b/g, (num) => (num === '2026' ? '2026' : '【 】'))
}

export function buildMemoryExcelModel(defaultData) {
  const rows = [
    { group: '头图', label: '城市名称', ref: '仅填写城市名，如：武汉、上海、成都（标题固定为「{城市}朴邻 2026年度记忆」）' },
  ]
  for (const section of defaultData.sections) {
    const group = `${section.num} ${section.title}`
    for (const item of section.items) {
      rows.push({
        group,
        label: item.name,
        ref: blankTemplateVars(item.detail),
      })
    }
  }
  rows.push({
    group: '底部',
    label: '口径备注',
    ref: '选填，显示在 04 运营右下角，如：注：数据统计截至2026年12月',
  })

  // Compute vertical merges for Column A (row indices are 1-based Excel rows; data starts at row 2)
  const merges = []
  let start = 0
  while (start < rows.length) {
    let end = start
    while (end + 1 < rows.length && rows[end + 1].group === rows[start].group) end += 1
    if (end > start) merges.push(`A${start + 2}:A${end + 2}`)
    start = end + 1
  }
  return { rows, merges }
}

const xmlEscape = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

function estimateRowHeight(refText, lineChars = 30) {
  const parts = String(refText || '').split('\n')
  let lines = 0
  for (const p of parts) {
    lines += Math.max(1, Math.ceil(p.length / lineChars))
  }
  return Math.max(28, lines * 18 + 14)
}

/**
 * Generate a polished, single-sheet .xlsx workbook with:
 * - 4 clean columns (板块 | 指标 | 请填写内容 | 填写参考)
 * - Vertically merged 板块 column
 * - Real OOXML sheet protection: ONLY Column C (请填写内容) is editable
 */
export async function generateMemoryTemplateXlsxBuffer(defaultData, JSZip) {
  const { rows, merges } = buildMemoryExcelModel(defaultData)
  const zip = new JSZip()

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="朴邻年终回顾填报" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  // Styles:
  // 0: default
  // 1: header locked (navy #162844, white bold)
  // 2: header input col C (accent blue #2563EB, white bold)
  // 3: col A merged group locked (slate #F1F5F9, dark navy bold, centered)
  // 4: col B label locked (slate #F8FAFC, dark #1E293B medium, left-center)
  // 5: col C INPUT UNLOCKED (pure white #FFFFFF, black, wrap, left-center, locked="0")
  // 6: col D reference locked (slate #F8FAFC, muted #475569, wrap, left-center)
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="11"/><name val="PingFang SC"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="PingFang SC"/></font>
    <font><b/><sz val="11"/><color rgb="FF162844"/><name val="PingFang SC"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF1E293B"/><name val="PingFang SC"/></font>
    <font><sz val="10"/><color rgb="FF475569"/><name val="PingFang SC"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF162844"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/>
    </xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/>
    </xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/>
    </xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="0"/>
    </xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/>
    </xf>
  </cellXfs>
</styleSheet>`

  const inlineCell = (ref, styleId, text) => (
    `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`
  )
  const emptyCell = (ref, styleId) => `<c r="${ref}" s="${styleId}"/>`

  const sheetRows = []
  // Header row (locked)
  sheetRows.push(
    `<row r="1" ht="32" customHeight="1">${inlineCell('A1', 1, '板块（已锁定）')}${inlineCell('B1', 1, '指标（已锁定）')}${inlineCell('C1', 2, '请填写内容（仅此列可编辑）')}${inlineCell('D1', 1, '填写参考（已锁定）')}</row>`,
  )

  rows.forEach((row, idx) => {
    const r = idx + 2
    const ht = estimateRowHeight(row.ref, 30)
    sheetRows.push(
      `<row r="${r}" ht="${ht}" customHeight="1">${inlineCell(`A${r}`, 3, row.group)}${inlineCell(`B${r}`, 4, row.label)}${emptyCell(`C${r}`, 5)}${inlineCell(`D${r}`, 6, row.ref)}</row>`,
    )
  })

  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`
    : ''

  const lastRow = rows.length + 1
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <cols>
    <col min="1" max="1" width="15" customWidth="1"/>
    <col min="2" max="2" width="16" customWidth="1"/>
    <col min="3" max="3" width="52" customWidth="1"/>
    <col min="4" max="4" width="56" customWidth="1"/>
  </cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <sheetProtection sheet="1" objects="1" scenarios="1" selectLockedCells="1" selectUnlockedCells="1"/>
  ${mergeXml}
  <dimension ref="A1:D${lastRow}"/>
</worksheet>`

  zip.file('[Content_Types].xml', contentTypes)
  zip.file('_rels/.rels', rootRels)
  zip.file('xl/workbook.xml', workbookXml)
  zip.file('xl/_rels/workbook.xml.rels', workbookRels)
  zip.file('xl/styles.xml', stylesXml)
  zip.file('xl/worksheets/sheet1.xml', sheetXml)

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
