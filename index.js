import * as core from '@actions/core'
import * as github from '@actions/github'

async function run() {
  try {
    const token = core.getInput('github-token', { required: true })
    const reviewersInput = core.getInput('reviewers') || ''
    const teamReviewersInput = core.getInput('team-reviewers') || ''
    const customComment = core.getInput('comment')

    const octokit = github.getOctokit(token)
    const context = github.context

    if (context.eventName !== 'workflow_run') {
      core.setFailed(`This action can only be run on workflow_run events. Current event: ${context.eventName}`)
      return
    }

    const workflowRunId = context.payload.workflow_run?.id
    if (!workflowRunId) {
      core.setFailed('No workflow_run ID found in context')
      return
    }

    const { data: run } = await octokit.rest.actions.getWorkflowRun({
      owner: context.repo.owner,
      repo: context.repo.repo,
      run_id: workflowRunId
    })

    if (run.actor?.login !== 'dependabot[bot]') {
      core.info(`Skipping: Actor is ${run.actor?.login}, not dependabot[bot]`)
      return
    }

    if (run.conclusion !== 'failure') {
      core.info(`Skipping: Workflow run conclusion is ${run.conclusion}, not failure`)
      return
    }

    if (!run.pull_requests || run.pull_requests.length === 0) {
      core.info('No pull request associated with this workflow run. Skipping.')
      return
    }

    const pullNumber = run.pull_requests[0].number
    core.info(`Processing PR #${pullNumber}`)

    const { data: pr } = await octokit.rest.pulls.get({
      owner: context.repo.owner,
      repo: context.repo.repo,
      pull_number: pullNumber
    })

    const reviewers = reviewersInput.split(',').map(r => r.trim()).filter(r => r)
    const teamReviewers = teamReviewersInput.split(',').map(t => t.trim()).filter(t => t)

    if (reviewers.length === 0 && teamReviewers.length === 0) {
      core.setFailed('At least one of `reviewers` or `team-reviewers` must be provided')
      return
    }

    const reviewRequests = []

    if (pr.requested_reviewers.length > 0 || pr.requested_teams.length > 0) {
      core.info('Reviews already requested for this PR. Not requesting more.')
    } else {
      reviewRequests.push(
        ...reviewers.map(r => ({ label: `user ${r}`, payload: { reviewers: [r] } })),
        ...teamReviewers.map(t => ({ label: `team ${t}`, payload: { team_reviewers: [t] } }))
      )
    }

    const errors = []
    let reviewersAdded = 0

    // GitHub rejects the whole request if any reviewer is invalid, so each one is requested separately
    for (const { label, payload } of reviewRequests) {
      try {
        await octokit.rest.pulls.requestReviewers({
          owner: context.repo.owner,
          repo: context.repo.repo,
          pull_number: pullNumber,
          ...payload
        })
        reviewersAdded++
        core.info(`Requested review from ${label}`)
      } catch (error) {
        errors.push(`Failed to request review from ${label}: ${error.message}`)
      }
    }

    try {
      const comment = customComment || 'dependabot was not able to automerge this pull request. Humans, please help 🤖'

      const comments = await octokit.paginate(octokit.rest.issues.listComments, {
        owner: context.repo.owner,
        repo: context.repo.repo,
        issue_number: pullNumber,
        per_page: 100
      })

      const commentExists = comments.some(c => c.body === comment)

      if (!commentExists) {
        await octokit.rest.issues.createComment({
          owner: context.repo.owner,
          repo: context.repo.repo,
          issue_number: pullNumber,
          body: comment
        })
        core.info('Successfully posted comment')
      } else {
        core.info('Comment already posted for this PR. Skipping.')
      }
    } catch (error) {
      errors.push(`Failed to post comment: ${error.message}`)
    }

    core.setOutput('pull-request-number', pullNumber)
    core.setOutput('reviewers-added', reviewersAdded)

    if (errors.length > 0) {
      core.setFailed(errors.join('\n'))
    }
  } catch (error) {
    core.setFailed(error.message)
  }
}

run()