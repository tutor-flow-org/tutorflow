import { studentRoutes } from "../config/routes";
import { TrainerHero } from "../cabinet/pages/TrainerPage";
import { ProgressView } from "../cabinet/pages/ProgressPage";
import { MaterialsView } from "../cabinet/pages/learn/MaterialsPage";
import { learnText } from "../cabinet/pages/learn/learn.ru";
import { Card } from "../cabinet/ui/Card";
import { PageHead } from "../cabinet/ui/PageHead";
import { Button } from "../cabinet/ui/Button";
import { CabinetLink } from "../cabinet/ui/CabinetLink";
import { CabinetDetails } from "../shared/cabinet/CabinetDetails";
import trainer from "../cabinet/pages/trainer/trainer.module.css";

/** Прежние визуальные блоки сохраняются и при отсутствии подключённого серверного сценария. */
export function LearnerSectionPage({ pathname }: { pathname: string }) {
  if (pathname === studentRoutes.progress)
    return <ProgressView progress={null} trainable={new Set()} />;
  if (pathname === studentRoutes.materials)
    return (
      <>
        <MaterialsView materials={[]} />
        <CabinetDetails title="Подробнее о материалах">
          <p>Материалы выданных работ доступны в разделе «Задания».</p>
          <CabinetLink href={studentRoutes.tasks}>Открыть задания</CabinetLink>
        </CabinetDetails>
      </>
    );
  if (pathname === studentRoutes.trainer)
    return (
      <div className={trainer.root}>
        <header className={trainer.heading}>
          <h1>{learnText.trainer.title}</h1>
        </header>
        <div className={trainer.grid}>
          <div className={trainer.main}>
            <section className={trainer.hero}>
              <TrainerHero
                canStart={false}
                emptyNote="Тренировки пока не подключены к рабочему кабинету."
              />
            </section>
            <section className={trainer.recommendations}>
              <h2>{learnText.trainer.recommendations}</h2>
              <p>Здесь появятся рекомендации по вашим результатам.</p>
            </section>
          </div>
          <aside className={trainer.aside}>
            <section className={trainer.controls}>
              <h2>Все тренировки</h2>
              <p>Сохранение результатов будет доступно после подключения тренажёра.</p>
            </section>
          </aside>
        </div>
      </div>
    );
  return (
    <>
      <PageHead title="Вариант ЕГЭ" subtitle="Подготовка в привычном формате" />
      <Card title="Экзаменационная работа">
        <p>Рабочий сценарий экзамена пока не подключён.</p>
        <Button disabled>Начать вариант</Button>
      </Card>
    </>
  );
}
