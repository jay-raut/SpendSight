from mcp.server.fastmcp import FastMCP

from tools.jobs import register_job_tools


mcp = FastMCP("spendsight")


register_job_tools(mcp)


if __name__ == "__main__":
    mcp.run()