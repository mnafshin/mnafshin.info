import type { CollectionEntry } from 'astro:content';
import { getSectionConceptArticles, getWeeklyArticles } from './articles';

export type DevtoolsArticle = CollectionEntry<'devtools'>;

/**
 * Series order of the DevTools articles on /devtools/.
 * Parts 01–19 of "Neovim as a Java IDE". There is no unpublished
 * curriculum beyond these articles, and this section has no weeklies.
 */
export const DEVTOOLS_CONCEPT_ORDER = [
  '01-installing-neovim-lazyvim-and-a-jdk',
  '02-java-language-support-with-jdtls',
  '03-diagnostics-and-quick-fixes',
  '04-spring-boot-language-support',
  '05-refactoring-java',
  '06-intellij-features-in-neovim',
  '07-debugging-spring-boot',
  '08-running-java-tests',
  '09-run-configurations-and-maven-tasks',
  '10-java-flight-recorder',
  '11-database-tool-dadbod',
  '12-docker-and-kubernetes-files',
  '13-clipboard',
  '14-neovim-inside-tmux',
  '15-ready-made-config',
  '16-ide-trainer',
  '17-flame-graphs-from-jfr',
  '18-observing-a-running-app',
  '19-a-complete-development-loop',
] as const;

/** Published DevTools concept articles, in series order. */
export async function getDevtoolsConceptArticles(): Promise<DevtoolsArticle[]> {
  return (await getSectionConceptArticles('devtools', DEVTOOLS_CONCEPT_ORDER)) as DevtoolsArticle[];
}

/** Published DevTools weekly reviews. This section has none. */
export async function getDevtoolsWeeklies(): Promise<DevtoolsArticle[]> {
  return (await getWeeklyArticles('devtools')) as DevtoolsArticle[];
}
