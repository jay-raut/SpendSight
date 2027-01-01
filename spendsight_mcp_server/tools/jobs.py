from client import SpendSightClient
import sys


client = SpendSightClient()


def register_job_tools(mcp):

    print("Registering job tools", file=sys.stderr)

    @mcp.tool()
    async def get_jobs_by_status(status: str):
        """
        Get processing jobs filtered by status.
        """
        return await client.get_jobs_by_status(status)


    @mcp.tool()
    async def retry_job(job_id: str):
        """
        Retry a completed or failed processing job.
        """
        return await client.retry_job(job_id)