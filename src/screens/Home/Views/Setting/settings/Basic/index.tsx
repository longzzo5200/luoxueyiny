import { memo } from 'react'

import Theme from '../Theme'
import Section from '../../components/Section'
import Source from './Source'
import SourceName from './SourceName'
import IsStartupAutoPlay from './IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from './IsStartupPushPlayDetailScreen'
import IsAutoHidePlayBar from './IsAutoHidePlayBar'
import IsAllowProgressBarSeek from './IsAllowProgressBarSeek'
import IsShowExitBtn from './IsShowExitBtn'

export default memo(() => {
  return (
    <Section title="基础设置">
      <IsStartupAutoPlay />
      <IsStartupPushPlayDetailScreen />
      <IsAutoHidePlayBar />
      <IsAllowProgressBarSeek />
      <IsShowExitBtn />
      <Theme />
      <Source />
      <SourceName />
    </Section>
  )
})
