import { sanitizeAuthorityGraphState } from './authorityGraphPersistence'
import {
  DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY,
  resolveDepartments,
} from './departmentCapabilities'
import { buildMissionIntakeDepartmentCasePacket } from './missionIntakeRouting'
import type { GameState } from './models'
import { caseTemplateMap } from './templates/caseTemplates'

const nestResearch = {
  templateId: 'combat_vampire_nest',
  departmentId: 'department:records-analysis',
  taskType: 'research_case',
  requiredWork: 2,
} as const

/** SPE-1028: derive ordinary workshop work from the open case and its current route. */
export function lookupDepartmentWorkshopCaseWork(
  game: Pick<GameState, 'cases' | 'authorityGraphState'>,
  caseId: string
) {
  const currentCase = game.cases[caseId]
  if (
    !currentCase ||
    currentCase.id !== caseId ||
    currentCase.status !== 'open' ||
    !Array.isArray(currentCase.assignedTeamIds) ||
    currentCase.assignedTeamIds.length !== 0 ||
    ![currentCase.tags, currentCase.requiredTags, currentCase.preferredTags].every(
      (tags) => Array.isArray(tags) && Array.from(tags).every((tag) => typeof tag === 'string')
    ) ||
    caseTemplateMap[currentCase.templateId]?.templateId !== nestResearch.templateId
  )
    return null

  const casePacket = buildMissionIntakeDepartmentCasePacket(currentCase)
  const { graph } = sanitizeAuthorityGraphState(game.authorityGraphState)
  const route = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY, graph)
  if (
    route.routeKind !== 'matched' ||
    route.primaryDepartment?.departmentId !== nestResearch.departmentId ||
    route.requirements.primaryTaskType !== nestResearch.taskType
  )
    return null

  return { ...nestResearch, casePacket }
}
